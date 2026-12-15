param([switch]$Install,[switch]$Disable,[switch]$Background)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$startup=Join-Path ([Environment]::GetFolderPath('Startup')) 'Codex Thread Colors.lnk'
if($Install -or $Disable){
    $shell=New-Object -ComObject WScript.Shell
    $link=$shell.CreateShortcut($startup)
    if((Test-Path -LiteralPath $startup) -and !$link.Arguments.Contains($PSCommandPath)){throw 'Shortcut belongs to another installation'}
    if($Disable){
        if(Test-Path -LiteralPath $startup){Remove-Item -LiteralPath $startup}
        return
    }
    $link.TargetPath=Join-Path $PSHOME 'powershell.exe'
    $link.Arguments='-NoLogo -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy RemoteSigned -File "'+$PSCommandPath+'" -Background'
    $link.WorkingDirectory=$PSScriptRoot
    $link.Save()
    return
}
$mutex=New-Object System.Threading.Mutex($false,'Local\CodexThreadColorsV2')
try{
    try{$owned=$mutex.WaitOne(0)}catch [System.Threading.AbandonedMutexException]{$owned=$true}
    if(!$owned){Write-Host 'Thread Colors already running'; return}
    $node=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    $pkg=Get-AppxPackage OpenAI.Codex | Select-Object -First 1
    $exe=Join-Path $pkg.InstallLocation 'app\ChatGPT.exe'
    function Get-Client {Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq $exe}}
    $client=Get-CimInstance Win32_Process -Filter "name='ChatGPT.exe'" | Where-Object {
        $_.ExecutablePath -eq $exe -and $_.CommandLine -notmatch '--type=' -and $_.CommandLine -match '--remote-debugging-port=\d+'
    } | Select-Object -First 1
    if($client -and $client.CommandLine -match '--remote-debugging-port=(\d+)'){
        $port=[int]$Matches[1]
        $owner=$client.ProcessId
    }else{
        if(Get-Client){
            Write-Host 'Waiting for ChatGPT to exit from tray...'
            while(Get-Client){Start-Sleep -Seconds 2}
        }
        $port=Get-Random -Minimum 49152 -Maximum 65535
        $style=if($Background){"Minimized"}else{"Normal"}
        $app=Start-Process -WindowStyle $style -FilePath $exe -ArgumentList ('--remote-debugging-port='+$port),'--remote-debugging-address=127.0.0.1' -PassThru
        $owner=$app.Id
    }
    for($i=0;$i -lt 30;$i++){
        $listener=@(Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue)
        if($listener.Count){break}
        Start-Sleep -Milliseconds 500
    }
    if($listener.Count -ne 1 -or $listener[0].OwningProcess -ne $owner -or $listener[0].LocalAddress -ne '127.0.0.1'){throw 'Cannot verify local listener. Quit ChatGPT.'}
    if($Background){
        & $node watch.cjs $port *> "$env:LOCALAPPDATA\CodexThreadColors.log"
    }else{ & $node watch.cjs $port }
}finally{
    if($owned){$mutex.ReleaseMutex()}
    $mutex.Dispose()
}
