from faster_whisper.vad import get_speech_timestamps,VadOptions
import numpy as np,subprocess,sys
f=subprocess.check_output(['node','-p',"require('./engine/mix.cjs').ffmpeg"],text=True).strip()
x=np.frombuffer(subprocess.check_output([f,'-v','error','-i',sys.argv[1],'-ac','1','-ar','16000','-f','f32le','-']),dtype='float32')
for thresh in (.25,.45):
 print(thresh,[(round(q['start']/16000,3),round(q['end']/16000,3)) for q in get_speech_timestamps(x,VadOptions(threshold=thresh,min_silence_duration_ms=120,speech_pad_ms=0,min_speech_duration_ms=80))])

