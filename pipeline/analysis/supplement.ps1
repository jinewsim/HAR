# Check department catalogue entries when the timetable has no description.
$ErrorActionPreference='Stop'
$root=Join-Path $PSScriptRoot '../..'
$dir=Join-Path $root outputs/analysis
$file="$dir/department.jsonl"
$have=@{}
foreach($path in "$dir/comments.jsonl",$file){
    if(Test-Path $path){
        Get-Content $path | ForEach-Object {
            $r=$_ | ConvertFrom-Json
            if($r.text -or $r.en){$have[$r.code]=1}
        }
    }
}
$courses=(Get-Content "$root/data/hansung-official.json" -Raw | ConvertFrom-Json).courses
$pages=@{}
$visited=@{}
function Read-Catalogue($url){
    Start-Sleep -Milliseconds 250
    (Invoke-WebRequest $url -TimeoutSec 20).Content
}
foreach($c in $courses){
    if($have[$c.code]){continue}
    foreach($url in ($c.memberships.source | Select-Object -Unique)){
        if($url -notmatch '^https://(www\.)?hansung\.ac\.kr/\w+/\d+/subview\.do$'){continue}
        try{
            if(!$pages.ContainsKey($url)){$pages[$url]=Read-Catalogue $url}
            foreach($tr in [regex]::Matches($pages[$url],'(?is)<tr\b[^>]*>.*?</tr>')){
                if(!$tr.Value.Contains($c.code) -or $tr.Value -notmatch 'href="(/curriculum/\w+/\d+/\d+/artclView.do)"'){continue}
                $detail=[uri]::new([uri]$url,$Matches[1]).AbsoluteUri
                if($visited[$detail]){continue}
                $visited[$detail]=1
                $s=Read-Catalogue $detail
                if(!$s.Contains($c.code)){continue}
                $cells=[regex]::Matches($s,'(?is)<td[^>]*>(.*?)</td>')
                $name=[Net.WebUtility]::HtmlDecode($cells[1].Groups[1].Value).Trim()
                $p=[regex]::Match($s,'(?is)<p class="content">(.*?)</p>').Groups[1].Value
                $text=([Net.WebUtility]::HtmlDecode($p) -replace '<[^>]+>',' ' -replace '\s+',' ').Trim()
                if($text.Length -lt 10){continue}
                @{code=$c.code;name=$name;source=$detail;text=$text;date=(Get-Date -Format yyyy-MM-dd)} | ConvertTo-Json -Compress | Add-Content $file
                $have[$c.code]=1
                break
            }
            if($have[$c.code]){break}
        }catch{Write-Warning "Department $($c.code) skipped";if($_ -match '429|403'){throw}}
    }
}
