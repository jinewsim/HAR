# PowerShell 7. Start an isolated, loopback-only MySQL instance for the HAR demo.
[CmdletBinding()]
param(
    [string]$MySqlHome = 'C:\Program Files\MySQL\MySQL Server 26.7',
    [switch]$DatabaseOnly,
    [switch]$MigrateH2,
    [switch]$VerifyMySql
)
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
$bin = Join-Path $MySqlHome 'bin'
$server = Join-Path $bin 'mysqld.exe'
if (!(Test-Path -LiteralPath $server)) { throw 'Specify -MySqlHome with the MySQL Server installation path.' }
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
    $result = & "$bin\mysql.exe" "--defaults-file=$app" --connect-timeout=2 -N -B -e "SELECT COUNT(*) FROM har.students" 2>$null
    return ($LASTEXITCODE -eq 0 -and $null -ne $result)
}
if (!(Test-Path -LiteralPath $root)) {
    if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $port) { throw "Port $port is busy" }
    New-Item -ItemType Directory -Path $root | Out-Null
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
if (!(Test-Path -LiteralPath $app) -or !(Test-Path -LiteralPath $data)) { throw 'Incomplete MySQL configuration. Inspect .local/mysql.' }
if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -notcontains $port) {
    $options = @('--no-defaults', "--basedir=""$MySqlHome""", "--datadir=""$data""", '--bind-address=127.0.0.1', "--port=$port", '--mysqlx=OFF', '--require-secure-transport=ON', "--log-error=""$root\server.log""")
    if (Test-Path -LiteralPath $init) { $options += "--init-file=""$init""" }
    $proc = Start-Process -FilePath $server -ArgumentList $options -WindowStyle Hidden -PassThru
    for ($attempt=0; $attempt -lt 50; $attempt++) {
        if ($proc.HasExited) { throw 'MySQL stopped. Check .local/mysql/server.log.' }
        Start-Sleep -Milliseconds 400
        if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains $port) { break }
    }
}
if (Test-Path -LiteralPath $init) {
    & "$bin\mysql.exe" "--defaults-file=$admin" -e "SELECT 1" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "HAR initialization failed" }
}
Get-Content -Raw 'src/main/resources/student-demo/schema.sql' | & "$bin\mysql.exe" "--defaults-file=$admin" har
if ($LASTEXITCODE -ne 0) { throw 'Failed to create the HAR schema.' }
if ((Test-Path -LiteralPath $init) -and (Test-HarDatabase)) { Remove-Item -LiteralPath $init }
if (!(Test-HarDatabase)) { throw 'HAR MySQL connection failed.' }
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
    java -jar build/libs/hsu-advisor-backend-1.1.0.jar --spring.profiles.active=student-demo --server.port=8094
} finally { Remove-Item Env:HAR_DB_PASSWORD }

} finally { Pop-Location }
