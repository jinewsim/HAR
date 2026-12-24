param([switch]$Details)
$ErrorActionPreference='Stop'
$dir=Join-Path $PSScriptRoot '../../outputs/analysis/careers/workpedia'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$root='https://www.wagework.go.kr/pt/b/a/retrieveOccp'
function Save-PortalData($name,$url,$body,$ref){
    $file=Join-Path $dir "$name.json"
    if(Test-Path $file){return}
    $h=@{'X-Requested-With'='XMLHttpRequest';Referer=$ref}
    $r=Invoke-RestMethod -Uri $url -Headers $h -Method Post -Body $body -TimeoutSec 30
    if(!$r.success){throw "No data for $name"}
    $r.data | ConvertTo-Json -Depth 20 | Set-Content -Encoding utf8 $file
    Start-Sleep -Milliseconds 400
}
if(!$Details){
    $roles=Import-Csv "$PSScriptRoot/../../data/analysis/careers/roles.csv"
    foreach($r in $roles){
        if($r.family -eq '소프트웨어·데이터'){continue}
        Save-PortalData $r.id "${root}SrchByJobCareListData.do" @{text=$r.name;limit=5;currentPageNo=1;recordCountPerPage=10;orderType=''} "${root}SrchByJobCare.do"
    }
}else{
    foreach($code in (Import-Csv "$PSScriptRoot/../../data/analysis/careers/workpedia-roles.csv" | Select-Object -ExpandProperty code)){
        if($code -notmatch '^K[0-9]{9}$'){throw 'Invalid code'}
        foreach($kind in 'Work','ChtrKnwg'){
            Save-PortalData "$code-$kind" "${root}Nvgt${kind}Data.do" @{konetOccpCd=$code} "${root}NvgtDtal.do?konetOccpCd=$code"
        }
    }
}


