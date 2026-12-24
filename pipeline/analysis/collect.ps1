param([switch]$Plans, [switch]$Historical)
$ErrorActionPreference='Stop'
$root = Join-Path $PSScriptRoot '../..'
$dir = Join-Path $root 'outputs/analysis'
New-Item $dir -ItemType Directory -Force | Out-Null
$base='https://info.hansung.ac.kr/jsp_21/student/kyomu/'
$url=$base+'siganpyo_aui_data.jsp'
$courses=(Get-Content "$root/data/hansung-official.json" -Raw -Encoding utf8 | ConvertFrom-Json).courses
function Get-PublicData($body) {
    Start-Sleep -Milliseconds 145
    (Invoke-WebRequest $url -Method Post -Body $body -TimeoutSec 16).Content
}
function Format-PlainText([string]$s) {
    ([Net.WebUtility]::HtmlDecode($s) -replace '<[^>]+>',' ' -replace '\s+',' ').Trim()
}
if (!$Plans -and !$Historical) {
    $file="$dir/comments.jsonl"
    $done=@{}
    if(Test-Path $file){Get-Content $file | ForEach-Object {$done[($_ | ConvertFrom-Json).code]=1}}
    foreach ($c in $courses) {
        if ($done[$c.code]) {continue}
        try {
            $row=([xml]((Get-PublicData @{gubun='comment';code=$c.code}) -replace '[\x00-\x08\x0B-\x1F]',' ')).root.items.item
            if ($row.code.InnerText -ne $c.code) {throw 'code mismatch'}
            $item=[ordered]@{code=$c.code;name=(Format-PlainText $row.code_value.InnerText);text=(Format-PlainText $row.comment.InnerText);en=(Format-PlainText $row.ecomment.InnerText);date=(Get-Date -Format yyyy-MM-dd)}
            $item | ConvertTo-Json -Compress | Add-Content $file -Encoding utf8
        } catch {Write-Warning "$($c.code) skipped";if($_ -match '429|403'){break}}
    }
    return
}

$index="$dir/sections.jsonl"
$known=@{}
foreach($course in $courses){$known[$course.code]=$course.name}
$terms='20262','20261'
if($Historical){
    # Older plans are for manual review only. Never mix them into current offerings.
    foreach($path in "$dir/comments.jsonl","$dir/plans.jsonl"){
        Get-Content $path | ForEach-Object {
            $record=$_ | ConvertFrom-Json
            if($record.text -or $record.en -or $record.plan){$known.Remove($record.code)}
        }
    }
    $terms='20252','20251'
    $index="$dir/prior-sections.jsonl"
}
if(!(Test-Path $index)){
    $seen=@{}
    foreach($term in $terms){
        $units=([xml](Get-PublicData @{gubun='jungonglist';syearhakgi=$term})).root.items.item
        foreach($unit in $units){
            $id=$unit.tcd.InnerText
            if(!$id){continue}
            try{
                $rows=([xml]((Get-PublicData @{gubun='history';syearhakgi=$term;sjungong=$id}) -replace '[\x00-\x08\x0B-\x1F]',' ')).rows.row
                foreach($row in $rows){
                    $code=$row.kwamokcode.InnerText
                    $plan=$row.plan.InnerText
                    if(!$code -or !$known[$code] -or !$plan -or $seen[$plan] -or !$plan.StartsWith($term)){continue}
                    $seen[$plan]=1
                    @{term=$term;code=$code;plan=$plan} | ConvertTo-Json -Compress | Add-Content "$index.partial"
                }
            }catch{Write-Warning "Time table $term $id";if($_ -match '429|403'){throw}}
        }
    }
    if(!(Test-Path "$index.partial")){return}
    Move-Item "$index.partial" $index
}
$file="$dir/plans.jsonl"
if($Historical){$file="$dir/prior-plans.jsonl"}
$done=@{}
if(Test-Path $file){Get-Content $file | ForEach-Object {$done[($_ | ConvertFrom-Json).plan]=1}}
$sections=Get-Content $index | ForEach-Object {$_ | ConvertFrom-Json}
$first=@{}
foreach($r in $sections){if(!$first[$r.code]){$first[$r.code]=$r}}
foreach($r in (@($first.Values)+$sections)){
    if ($done[$r.plan]){continue}
    $done[$r.plan]=1
    try{
        Start-Sleep -Milliseconds 155
        $body=@{type='view';yearhakgi=$r.term;code=$r.plan}
        $res=Invoke-RestMethod ($base+'suupplan_main_view_data.jsp') -Method Post -Body $body -TimeoutSec 16
        if($res -is [string]){$res=$res|ConvertFrom-Json}
        $d=$res.data[0]
        if($d.kwamok -ne $r.code -or "$($d.data_year)$($d.hakgi)" -ne $r.term){throw 'mismatch'}
        $weeks=1..15 | ForEach-Object {Format-PlainText $d."j${_}juje"}
        $item=[ordered]@{code=$r.code;name=(Format-PlainText $d.kwamokname);term=$r.term;plan=$r.plan;overview=(Format-PlainText $d.gaeyo);goals=(Format-PlainText $d.mokpyo);weeks=$weeks;date=(Get-Date -Format yyyy-MM-dd)}
        if(($item.overview+$item.goals+($weeks -join '')).Length -gt 10){
            $item | ConvertTo-Json -Compress | Add-Content $file -Encoding utf8
        }
    }catch{Write-Warning "Plan $($r.code) skipped";if($_ -match '429|403'){break}}
}

