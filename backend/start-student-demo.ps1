# PowerShell 7. Start an isolated, loopback-only MySQL instance for the HAR demo.
[CmdletBinding()]
param(
    [string]$MySqlHome = 'C:\Program Files\MySQL\MySQL Server 26.7',
    [switch]$DatabaseOnly,
    [switch]$MigrateH2,
    # Start student-demo once first so the application initializes demo students and accounts.
    [switch]$VerifyMySql
)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
$bin = Join-Path $MySqlHome 'bin'
$server = Join-Path $bin 'mysqld.exe'
$mysqlExe = Join-Path $bin 'mysql.exe'
if (!(Test-Path -LiteralPath $server -PathType Leaf) -or !(Test-Path -LiteralPath $mysqlExe -PathType Leaf)) { throw 'Both mysqld.exe and mysql.exe are required. Specify -MySqlHome with the MySQL Server installation path.' }
$root = Join-Path $PSScriptRoot '.local\mysql'
$data = Join-Path $root 'data'
$app = Join-Path $root 'app.cnf'
$admin = Join-Path $root 'admin.cnf'
$init = Join-Path $root 'bootstrap.sql'
$port = 13306
function New-HarPassword {
    return [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)) + 'Aa1!'
}
function Test-HarDatabase {
    if (!(Test-Path -LiteralPath $app)) { return $false }
    $result = & $mysqlExe "--defaults-file=$app" --connect-timeout=2 -N -B -e "SELECT COUNT(*) FROM har.students" 2>$null
    return ($LASTEXITCODE -eq 0 -and $null -ne $result)
}
$createdRoot = $false
try {
    if (!(Test-Path -LiteralPath $root)) {
        if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $port) { throw "Port $port is busy" }
        New-Item -ItemType Directory -Path $root | Out-Null
        $createdRoot = $true
        $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
        & icacls.exe $root /inheritance:r /grant:r ("*" + $sid + ":(OI)(CI)F") | Out-Null
        if ($LASTEXITCODE -ne 0) { throw 'Could not protect the private DB directory.' }
        $rootPass = New-HarPassword
        $appPass = New-HarPassword
        $common = "[client]$([Environment]::NewLine)host=127.0.0.1$([Environment]::NewLine)protocol=tcp$([Environment]::NewLine)port=$port$([Environment]::NewLine)ssl-mode=REQUIRED"
        @($common,'user=root',"password=$rootPass") | Set-Content -LiteralPath $admin -Encoding ascii
        @($common,'user=har_app',"password=$appPass") | Set-Content -LiteralPath $app -Encoding ascii
        & $server --no-defaults "--basedir=$MySqlHome" "--datadir=$data" --initialize "--log-error=$root\initialize.log"
        if ($LASTEXITCODE -ne 0) { throw 'MySQL initialization failed.' }
        @("ALTER USER 'root'@'localhost' IDENTIFIED BY '$rootPass';",
          "CREATE DATABASE IF NOT EXISTS har CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_bin;",
          "CREATE USER IF NOT EXISTS 'har_app'@'127.0.0.1' IDENTIFIED BY '$appPass' REQUIRE SSL;",
          "GRANT SELECT, INSERT, UPDATE, DELETE ON har.* TO 'har_app'@'127.0.0.1';") | Set-Content -LiteralPath $init -Encoding ascii
    }
    if (!(Test-Path -LiteralPath $app) -or !(Test-Path -LiteralPath $data)) { throw 'Incomplete MySQL configuration. Stop the demo MySQL instance, back up and move .local/mysql aside, then retry.' }
    if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -notcontains $port) {
        $options = @('--no-defaults', "--basedir=""$MySqlHome""", "--datadir=""$data""", '--bind-address=127.0.0.1', "--port=$port", '--mysqlx=OFF', '--require-secure-transport=ON', "--log-error=""$root\server.log""")
        if (Test-Path -LiteralPath $init) { $options += "--init-file=""$init""" }
        $proc = Start-Process -FilePath $server -ArgumentList $options -WindowStyle Hidden -PassThru
        for ($attempt=0; $attempt -lt 50; $attempt++) {
            if ($proc.HasExited) { throw 'MySQL stopped. Check .local/mysql/server.log.' }
            Start-Sleep -Milliseconds 400
            if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $port) { break }
        }
        if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -notcontains $port) {
            throw "Timed out after 20 seconds waiting for MySQL on port $port. Check .local/mysql/server.log."
        }
    }
    if (Test-Path -LiteralPath $init) {
        & $mysqlExe "--defaults-file=$admin" -e "SELECT 1" | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "HAR initialization failed" }
    }
    Get-Content -Raw 'src/main/resources/student-demo/schema.sql' | & $mysqlExe "--defaults-file=$admin" har
    if ($LASTEXITCODE -ne 0) { throw 'Failed to create the HAR schema.' }
    if ((Test-Path -LiteralPath $init) -and (Test-HarDatabase)) { Remove-Item -LiteralPath $init }
    if (!(Test-HarDatabase)) { throw 'HAR MySQL connection failed.' }
} catch {
    if ($createdRoot) {
        Remove-Item -LiteralPath $init -Force -ErrorAction SilentlyContinue
        throw "New MySQL setup failed: $_ Stop the demo mysqld if running, check logs in $root, remove any remaining private bootstrap.sql, then move $root aside and retry."
    }
    throw
}
Write-Host 'HAR MySQL ready on 127.0.0.1:13306'
if ($DatabaseOnly) { return }
$env:HAR_DB_PASSWORD = ((Get-Content -LiteralPath $app | Where-Object { $_.StartsWith('password=') }) -split '=',2)[1]
try {
    if ($VerifyMySql) {
        $env:HAR_VERIFY_MYSQL = 'true'
        try {
            & .\gradlew.bat test --tests '*MySqlStudentTest' --rerun-tasks --console=plain
            if ($LASTEXITCODE -ne 0) { throw 'MySQL verification failed.' }
        } finally { Remove-Item Env:HAR_VERIFY_MYSQL }
        return
    }
    if ($MigrateH2) {
        & .\gradlew.bat migrateStudents --console=plain
        if ($LASTEXITCODE -ne 0) { throw "H2 migration failed." }
        return
    }
    $appPort = 8094
    if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $appPort) {
        throw "Port $appPort is busy. Stop the process using it before starting student-demo."
    }
    java -jar build/libs/hsu-advisor-backend-1.1.0.jar --spring.profiles.active=student-demo "--server.port=$appPort"
    if ($LASTEXITCODE -ne 0) { throw "student-demo exited with code $LASTEXITCODE." }
} finally { Remove-Item Env:HAR_DB_PASSWORD }

} finally { Pop-Location }
