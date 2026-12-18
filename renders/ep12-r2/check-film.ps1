$ErrorActionPreference='Continue'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '../..')
$ff=node -p "require('./engine/mix.cjs').ffmpeg"
$mp4='renders/ep12-r2/ep12.mp4'
$check='renders/ep12-r2'
& $ff -hide_banner -i $mp4 2>&1 | Select-String 'Duration:|Video:|Audio:'
& $ff -loglevel error -xerror -i $mp4 -map 0:v -map 0:a -progress pipe:1 -f null - | Select-Object -Last 13
if($LASTEXITCODE -ne 0){throw "decode"}
& $ff -y -v error -i $mp4 -vf "select='eq(n,5)+eq(n,34)+eq(n,105)+eq(n,183)+eq(n,236)+eq(n,314)+eq(n,369)+eq(n,401)+eq(n,446)+eq(n,463)+eq(n,538)+eq(n,627)+eq(n,686)+eq(n,757)+eq(n,839)+eq(n,890)+eq(n,924)+eq(n,961)+eq(n,1001)+eq(n,1047)+eq(n,1147)+eq(n,1246)+eq(n,1319)+eq(n,1360)+eq(n,1428)+eq(n,1488)+eq(n,1548)+eq(n,1599)+eq(n,1653)+eq(n,1710)',scale=198:352:flags=lanczos,tile=6x5:padding=4:color=0x141E3A" -frames:v 1 -q:v 2 "$check/film-sheet.jpg"
& .venv/Scripts/python.exe renders/ep12-r2/verify.py
if($LASTEXITCODE -ne 0){throw "audio check"}
node renders/ep12-r2/package.cjs
if($LASTEXITCODE -ne 0){throw "cover"}
$orig="output/ep12/ep12.mp4"
$ErrorActionPreference='Stop'
$aac=& $ff -v error -i $mp4 -map 0:a -c copy -f hash -hash sha256 -
$prev=& $ff -v error -i $orig -map 0:a -c copy -f hash -hash sha256 -
if(!$aac -or $aac -ne $prev){throw 'AAC mismatch'}
Write-Output $aac
$segment="trim=start_frame=441:end_frame=1140,setpts=PTS-STARTPTS,select='between(n,0,119)+between(n,468,573)+between(n,641,698)',setpts=2*N/(30*TB),scale=540:960"
& $ff -v error -y -i $orig -i $mp4 -filter_complex "[0:v]${segment}[l];[1:v]${segment}[r];[l][r]hstack=inputs=2[v]" -map "[v]" -an -c:v libx264 -crf 17 -pix_fmt yuv420p -r 30 -movflags +faststart "$check/compare.mp4"
if($LASTEXITCODE -ne 0){throw 'comparison'}
$stills="select='eq(n,466)+eq(n,532)+eq(n,960)+eq(n,1004)+eq(n,1125)',crop=1080:860:0:720,scale=432:344"
& $ff -v error -y -i $orig -i $mp4 -filter_complex "[0:v]${stills}[l];[1:v]${stills}[r];[l][r]hstack=inputs=2,tile=1x5:padding=4:color=0x141E3A[v]" -map "[v]" -frames:v 1 -q:v 2 "$check/compare.jpg"
if($LASTEXITCODE -ne 0){throw 'stills'}
