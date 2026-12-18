from faster_whisper import WhisperModel
import subprocess, sys
import numpy as np

original, mux = sys.argv[1:3]
ffmpeg = subprocess.check_output(['node','-p',"require('./engine/mix.cjs').ffmpeg"],text=True).strip()
model = WhisperModel("small",device="cpu",compute_type="int8",cpu_threads=6,download_root='engine/test_out/ep12/model',local_files_only=True)
for name, before, after in [
    ('boss-calls', (33.22,36.9), (32.72,35.77)),
    ('boss-rebuke', (36.9,43.67), (36.55,41.97)),
    ('apology-report',(44.22,48.30),(42.45,46.70)),
    ('ending',(49.37,57.35),(50.1,56.67)),
]:
    for label, path, (begin,end) in [('source',original,before),('final',mux,after)]:
        raw=subprocess.check_output([ffmpeg,'-v','error','-ss',str(begin),'-i',path,'-t',str(end-begin),'-ac','1','-ar','16000','-f','f32le','pipe:1'])
        y=np.frombuffer(raw,dtype='float32').copy()
        segments,_=model.transcribe(y,language='ko',beam_size=4,condition_on_previous_text=False)
        print(name,label,[(round(begin+s.start,2),round(begin+s.end,2),s.text) for s in segments],flush=True)

