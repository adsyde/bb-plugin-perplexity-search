$ErrorActionPreference='Stop'
$root=Join-Path $env:LOCALAPPDATA 'BB-Search'
$entry=(Get-Command bb.cmd).Source -replace '\.cmd$',''
if(!(Test-Path $entry)){throw 'BB CLI not found'}
New-Item -Force -ItemType Directory $root | Out-Null
function FetchZip($url,$hash,$target){
  $tmp=Join-Path $env:TEMP ([guid]::NewGuid().ToString()+'.zip')
  try{
    Invoke-WebRequest -UseBasicParsing $url -OutFile $tmp
    if(!$hash -or (Get-FileHash $tmp).Hash -ne $hash){throw 'Invalid archive digest'}
    Expand-Archive -LiteralPath $tmp -DestinationPath $target -Force
  }finally{if(Test-Path $tmp){Remove-Item -LiteralPath $tmp}}
}
$node="$root\node.exe"
if(!(Test-Path $node)){
  $version=(Invoke-RestMethod https://nodejs.org/dist/index.json | Where-Object {$_.lts -and $_.files -contains 'win-x64-zip'} | Select-Object -First 1).version
  if($version -notmatch '^v\d+\.\d+\.\d+$'){throw 'No Node LTS'}
  $base="https://nodejs.org/dist/$version"
  $name="node-$version-win-x64"
  $hash=((Invoke-WebRequest -UseBasicParsing "$base/SHASUMS256.txt").Content -split "`n" | Where-Object {$_.Trim().EndsWith("  $name.zip")}) -split ' '
  FetchZip "$base/$name.zip" $hash[0] $root
  Copy-Item "$root\$name\node.exe" $node
}
if(!(Test-Path "$root\browser\brave.exe")){
  $release=Invoke-RestMethod https://api.github.com/repos/brave/brave-browser/releases/latest
  $asset=$release.assets | Where-Object name -eq "brave-$($release.tag_name)-win32-x64.zip"
  if($asset.digest -notmatch '^sha256:[0-9a-f]{64}$'){throw 'No Brave digest'}
  FetchZip $asset.browser_download_url $asset.digest.Substring(7) "$root\browser"
}
$sig=Get-AuthenticodeSignature "$root\browser\brave.exe"
if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Brave Software'){throw 'Invalid Brave signature'}
$npm=Get-ChildItem "$root\node-v*\node_modules\npm\bin\npm-cli.js" | Select-Object -First 1 -ExpandProperty FullName
if(!$npm){$npm="$env:LOCALAPPDATA\Programs\bb\resources\app.asar.unpacked\node_modules\npm\bin\npm-cli.js"}
Copy-Item "$PSScriptRoot\package.json","$PSScriptRoot\search.mjs","$PSScriptRoot\catalog.mjs" $root -Force
& $node $npm install --prefix $root --ignore-scripts --no-audit --no-fund
if($LASTEXITCODE){throw 'Dependency installation failed'}
& $node "$PSScriptRoot\register.mjs" $entry
if($LASTEXITCODE){throw 'BB registration failed'}
