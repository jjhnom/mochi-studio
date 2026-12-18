$ErrorActionPreference='Continue'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '../..')
$ff=node -p "require('./engine/mix.cjs').ffmpeg"
$mp4='renders/ep12-r3/ep12.mp4'
$check='renders/ep12-r3'
& $ff -hide_banner -i $mp4 2>&1 | Select-String 'Duration:|Video:|Audio:'
& $ff -loglevel error -xerror -i $mp4 -map 0:v -map 0:a -progress pipe:1 -f null - | Select-Object -Last 13
if($LASTEXITCODE -ne 0){throw "decode"}
& $ff -y -v error -i $mp4 -vf "select='eq(n,5)+eq(n,34)+eq(n,105)+eq(n,183)+eq(n,236)+eq(n,314)+eq(n,369)+eq(n,401)+eq(n,446)+eq(n,463)+eq(n,538)+eq(n,627)+eq(n,686)+eq(n,757)+eq(n,839)+eq(n,890)+eq(n,924)+eq(n,961)+eq(n,1001)+eq(n,1047)+eq(n,1147)+eq(n,1246)+eq(n,1319)+eq(n,1360)+eq(n,1428)+eq(n,1488)+eq(n,1548)+eq(n,1599)+eq(n,1653)+eq(n,1710)',scale=198:352:flags=lanczos,tile=6x5:padding=4:color=0x141E3A" -frames:v 1 -q:v 2 "$check/film-sheet.jpg"
& .venv/Scripts/python.exe renders/ep12-r3/verify.py
if($LASTEXITCODE -ne 0){throw "audio check"}
node renders/ep12-r3/package.cjs
if($LASTEXITCODE -ne 0){throw "cover"}
$orig="output/ep12-r2/ep12.mp4"
$ErrorActionPreference='Stop'
$aac=& $ff -v error -i $mp4 -map 0:a -c copy -f hash -hash sha256 -
$prev=& $ff -v error -i $orig -map 0:a -c copy -f hash -hash sha256 -
if(!$aac -or $aac -ne $prev){throw 'AAC mismatch'}
Write-Output $aac
$edits="[0:v]trim=start_frame=491:end_frame=595,setpts=PTS-STARTPTS[x];[0:v]trim=start_frame=1082:end_frame=1209,setpts=PTS-STARTPTS[y];[0:a]atrim=start_sample=785600:end_sample=952000,asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st=3.45:d=0.015[a];[0:a]atrim=start_sample=1731200:end_sample=1934400,asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st=4.21:d=0.02[b];[x][a][y][b]concat=n=2:v=1:a=1[v][s]"
& $ff -v error -y -i $mp4 -filter_complex $edits -map "[v]" -map "[s]" -c:v libx264 -crf 16 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "$check/two-shots.mp4"
if($LASTEXITCODE -ne 0){throw "extract"}
& $ff -v error -y -i "$check/two-shots.mp4" -vf "select='eq(n,3)+eq(n,20)+eq(n,51)+eq(n,69)+eq(n,82)+eq(n,101)+eq(n,107)+eq(n,126)+eq(n,159)+eq(n,187)+eq(n,205)+eq(n,228)',scale=232:412,tile=6x2:padding=3" -frames:v 1 -q:v 2 "$check/two-shots.jpg"
if($LASTEXITCODE -ne 0){throw "pose sheet"}
