$ErrorActionPreference='Stop'
Set-Location -LiteralPath (Join-Path $PSScriptRoot '../..')
$ff=node -p "require('./engine/mix.cjs').ffmpeg"
$mp4='renders/ep12/ep12.mp4'
$check='renders/ep12'
& $ff -hide_banner -i $mp4 2>&1 | Select-String 'Duration:|Video:|Audio:'
& $ff -loglevel error -xerror -i $mp4 -map 0:v -map 0:a -progress pipe:1 -f null - | Select-Object -Last 13
if($LASTEXITCODE -ne 0){throw "decode"}
& $ff -y -v error -i $mp4 -vf "select='eq(n,5)+eq(n,34)+eq(n,105)+eq(n,183)+eq(n,236)+eq(n,314)+eq(n,369)+eq(n,401)+eq(n,446)+eq(n,463)+eq(n,538)+eq(n,627)+eq(n,686)+eq(n,757)+eq(n,839)+eq(n,890)+eq(n,924)+eq(n,961)+eq(n,1001)+eq(n,1047)+eq(n,1147)+eq(n,1246)+eq(n,1319)+eq(n,1360)+eq(n,1428)+eq(n,1488)+eq(n,1548)+eq(n,1599)+eq(n,1653)+eq(n,1710)',scale=198:352:flags=lanczos,tile=6x5:padding=4:color=0x141E3A" -frames:v 1 -q:v 2 "$check/film-sheet.jpg"
& .venv/Scripts/python.exe renders/ep12/verify.py
if($LASTEXITCODE -ne 0){throw "audio check"}
node renders/ep12/package.cjs
& $ff -y -v error -i "$check/ep12_cover.jpg" -vf scale=360:640 -q:v 2 engine/test_out/ep12/cover.jpg
$env:PYTHONIOENCODING='utf-8'
& engine/test_out/ep12/asr/Scripts/python.exe engine/test_out/ep12/listen.py $mp4 "$check/transcription.json"

