const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')
const { execFile, execFileSync } = require('node:child_process')
const { promisify } = require('node:util')
const { direct, validate } = require('../engine/production/direct.cjs')
const { envelope } = require('../engine/motion.cjs')
const { ffmpeg } = require('../engine/mix.cjs')
const { real } = require('../engine/production/outdir.cjs')
const music = require('../engine/production/music.cjs')

const run = promisify(execFile)
const root = path.resolve(__dirname, '..')
const workRoot = path.join(root, 'engine', 'test_out', 'cut-editor')
const read = file => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
const save = (file, value) => fs.writeFileSync(file, JSON.stringify(value, null, 2) + '\n')
const fps = 30
const frame = seconds => Math.round(seconds * fps)
const seconds = frames => +(frames / fps).toFixed(4)
const framings = { knee: '무릎 위', bust: '상반신', portrait: '얼굴 클로즈업', low: '낮은 앵글', high: '높은 앵글' }
const actionNames = { stick: '종이 붙이기', exit: '화면 밖으로 걷기', phone: '휴대폰', handoff: '물건 전달', run: '달리기', eat: '먹기', drink: '마시기' }

function describe(ep, script, takes) {
  const total = frame(ep.shots.at(-1).start + ep.shots.at(-1).dur)
  const rows = ep.shots.map((shot, i) => {
    const voice = ep.voices[i].start
    const gap = i ? voice - ep.voices[i - 1].start - takes[i - 1].duration : voice
    const exit = ep.studio.lines[i - 1]?.actions?.find(action => action.type === 'exit')
    return {
      who: script.lines[i].who, text: script.lines[i].text.replaceAll('/', ' '),
      start: frame(shot.start), end: frame(shot.start + shot.dur), voice: frame(voice),
      gap: Math.max(0, frame(gap)), lead: frame(voice - shot.start),
      inner: ep.voices[i].inner, framing: script.lines[i].framing,
      camera: ep.studio.lines[i].camera?.name,
      overlap: script.lines[i].overlap != null || gap < -1 / fps,
      exitFrame: exit ? Math.ceil(exit.t1 * fps - 1e-6) : null,
      actions: (ep.studio.lines[i].actions ?? []).map(a => ({
        name: actionNames[a.type] ?? a.type,
        start: frame(a.times?.contact ?? a.t0),
      })),
    }
  })
  rows.forEach((row, i) => {
    const actionStart = row.exitFrame == null ? row.start : (rows[i - 1]?.actions[0]?.start ?? row.start)
    row.clip = { from: Math.max(0, Math.min(row.start - 45, actionStart - 12)), to: row.end }
  })
  return { total, rows, notices: (ep.studio.skipped ?? []).filter(note => note.requested || ['stick', 'exit'].includes(note.what)) }
}

function candidate(script, takes, envelopes, baseline, { line, delay, framing }) {
  const row = baseline.rows[line]
  if (!Number.isInteger(line) || !row || !Number.isInteger(delay) || Math.abs(delay) > fps ||
      typeof framing !== 'string' || (framing && !Object.hasOwn(framings, framing))) {
    throw Error('대사, 여백 또는 구도를 확인해 주세요.')
  }
  if (!delay && !framing) throw Error('여백이나 구도를 바꿔 주세요.')
  if (delay && (row.overlap || row.gap + delay < 0)) throw Error('겹치는 대사나 0초 미만 여백은 이 화면에서 조정할 수 없습니다.')
  const draft = structuredClone(script)
  const edit = draft.lines[line]
  if (delay) {
    edit.gap = seconds(row.gap + delay)
    if (line > 0) edit.lead = seconds(row.lead)
  }
  if (framing) {
    if (edit.camera != null || script.camera != null || row.actions.length || edit.framing === 'clock') {
      throw Error('소품·동작 또는 수동 카메라가 정한 구도의 대사는 여백만 조정할 수 있습니다.')
    }
    edit.framing = framing
  }
  // The planner reads line direction from the dubbed lines. Keep their audio metadata and apply the edit there too.
  const dubbed = takes.slice()
  dubbed[line] = { ...takes[line], gap: edit.gap, lead: edit.lead, framing: edit.framing }
  const ep = direct(draft, dubbed, envelopes, 8)
  const model = describe(ep, draft, dubbed)
  const result = model.rows[line]
  if (delay && row.exitFrame != null && (result.exitFrame == null || result.start < result.exitFrame + 6)) {
    throw Error('걷기가 잘릴 수 있습니다. 모찌가 화면 밖으로 나간 뒤 최소 0.20초가 남도록 여백을 늘려 주세요.')
  }
  return { draft, ep, model, dubbed, clip: result.clip }
}

function readEpisode(id) {
  const dir = path.join(root, 'renders', id)
  const script = read(path.join(dir, 'script.json'))
  validate(script)
  const ep = read(path.join(dir, id + '.json'))
  const takes = read(path.join(dir, 'takes.json'))
  if (script.studioVersion !== 10 || ep.fps !== fps || !ep.studio ||
      [ep.voices, ep.shots, ep.studio.lines, takes].some(rows => rows.length !== script.lines.length) ||
      takes.some((take, i) => !/^voice-\d+\.wav$/.test(take.file) || take.file !== ep.voices[i].file ||
        take.text !== script.lines[i].text || take.who !== script.lines[i].who)) {
    throw Error('이 도구는 저장된 V10 통합 대본·장면·더빙이 일치하는 회차를 지원합니다.')
  }
  const original = [path.join(dir, id + '.mp4'), path.join(root, 'output', id, id + '.mp4')]
    .find(file => fs.existsSync(file))
  if (!original) throw Error('기존 렌더 영상이 필요합니다.')
  const baseline = describe(ep, script, takes)
  baseline.rows.forEach((row, i) => {
    row.lockCamera = script.lines[i].camera != null || script.camera != null || !!row.actions.length || row.framing === 'clock'
  })
  return { script, takes, dir, baseline, original }
}

function voiceEnvelopes(source) {
  return source.takes.map(take => {
    const pcm = execFileSync(ffmpeg, ['-v', 'error', '-i', path.join(source.dir, take.file), '-f', 'f32le', '-ac', '1', '-ar', '48000', 'pipe:1'], { maxBuffer: 36e6 })
    return envelope(new Float32Array(pcm.buffer, pcm.byteOffset, pcm.length / 4), 1)
      .map((value, i) => take.tags?.some(tag => i / fps < tag.end && (i + 1) / fps > tag.start) ? null : value)
  })
}

async function renderPreview(source, variant, folder) {
  const work = name => path.join(folder, name)
  const takes = variant.dubbed.map(({ breath, sigh, laugh, ...take }) => take)
  for (const take of takes) fs.copyFileSync(path.join(source.dir, take.file), work(take.file))
  const ep = { ...variant.ep, size: [360, 640] }
  for (const file of new Set(ep.sfx.map(cue => cue.file))) {
    if (file === 'sweat.wav') music.sweat(work(file))
    else fs.copyFileSync(path.join(root, 'assets', 'sfx', file), work(file))
  }
  music(ep, work(ep.music.file))
  save(work('takes.json'), takes)
  save(work('scene.json'), ep)
  const python = path.join(root, '.venv', 'Scripts', 'python.exe')
  const options = { cwd: root, windowsHide: true, maxBuffer: 1024 * 1024, timeout: 10 * 60 * 1000 }
  const room = await run(process.env.MOCHI_PYTHON || (fs.existsSync(python) ? python : 'python'),
    [path.join(root, 'engine', 'production', 'room8.py'), folder, 'scene'], options)
  const video = await run(process.execPath, [path.join(root, 'engine', 'render.cjs'), work('scene.json'), work('preview.mp4'),
    '--range', `${variant.clip.from}:${variant.clip.to}`], options)
  fs.writeFileSync(work('preview.log'), room.stderr + video.stdout + video.stderr)
}

function sendVideo(req, res, file) {
  const size = fs.statSync(file).size
  const range = req.headers.range
  const mime = { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes' }
  function stream(options) {
    const data = fs.createReadStream(file, options)
    res.on('close', () => data.destroy())
    data.on('error', error => res.destroy(error))
    data.pipe(res)
  }
  if (!range) {
    res.writeHead(200, { ...mime, 'Content-Length': size })
    return stream()
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  const start = match?.[1] ? +match[1] : Math.max(0, size - +(match?.[2] ?? 0))
  const end = match?.[1] && match[2] ? Math.min(+match[2], size - 1) : size - 1
  if (!match || start > end) return res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end()
  res.writeHead(206, { ...mime, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 })
  return stream({ start, end })
}

async function input(req) {
  let body = ''
  for await (const chunk of req) {
    body += chunk
    if (body.length > 2048) throw Error('편집 요청이 너무 큽니다.')
  }
  return JSON.parse(body)
}

function start(episode = '11', port = 0) {
  if (!/^\d{1,4}$/.test(episode) || +episode < 1) throw Error('회차를 숫자로 지정해 주세요.')
  const id = 'ep' + String(+episode).padStart(2, '0')
  const source = readEpisode(id)
  const html = fs.readFileSync(path.join(__dirname, 'cut-editor.html'))
  const jobs = new Map()
  let busy = false, envelopes, origin
  const server = http.createServer(async (req, res) => {
    const json = (value, status = 200) => res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }).end(JSON.stringify(value))
    if ('http://' + req.headers.host !== origin) return json({ error: '로컬 편집기 주소를 사용해 주세요.' }, 403)
    if (req.method === 'GET' && req.url === '/') return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html)
    if (req.method === 'GET' && req.url === '/api/episode') {
      const { baseline, script } = source
      return json({ id, title: script.title, fps, baseline, framings })
    }
    if (req.method === 'GET' && req.url === '/original.mp4') return sendVideo(req, res, source.original)
    const request = /^\/runs\/(\d+)\/(status|preview\.mp4|script\.json)$/.exec(req.url)
    if (req.method === 'GET' && request) {
      const job = jobs.get(+request[1])
      if (!job) return json({ error: '작업을 찾을 수 없습니다.' }, 404)
      if (request[2] === 'status') return json({ state: job.state, error: job.error })
      if (request[2] === 'preview.mp4' && job.state === 'ready') return sendVideo(req, res, path.join(job.folder, 'preview.mp4'))
      if (request[2] === 'script.json') return res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${id}-cut-${request[1]}.json"`,
      }).end(fs.readFileSync(path.join(job.folder, 'script.json')))
    }
    if (req.method !== 'POST' || req.url !== '/api/preview') return json({ error: '주소를 찾을 수 없습니다.' }, 404)
    if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') return json({ error: '편집기 화면에서 요청해 주세요.' }, 403)
    if (busy) return json({ error: '진행 중인 미리보기가 있습니다.' }, 409)
    busy = true
    try {
      const change = await input(req)
      if (!envelopes) envelopes = voiceEnvelopes(source)
      const variant = candidate(source.script, source.takes, envelopes, source.baseline, change)
      if (real(workRoot) !== workRoot) throw Error('미리보기 폴더 위치를 확인해 주세요.')
      fs.mkdirSync(workRoot, { recursive: true })
      const folder = fs.mkdtempSync(path.join(workRoot, id + '-'))
      const job = { state: 'rendering', folder }
      const number = jobs.size + 1
      save(path.join(folder, 'script.json'), variant.draft)
      save(path.join(folder, 'plan10.json'), variant.ep.studio)
      jobs.set(number, job)
      json({ number, clip: variant.clip, model: variant.model, folder })
      try {
        await renderPreview(source, variant, folder)
        job.state = 'ready'
      } catch (error) {
        job.state = 'failed'
        job.error = '미리보기 생성에 실패했습니다. 작업 폴더의 preview.log를 확인해 주세요.'
        fs.writeFileSync(path.join(folder, 'preview.log'), [error.message, error.stdout, error.stderr].filter(Boolean).join('\n'))
      }
    } catch (error) {
      if (!res.headersSent) json({ error: error.message }, 400)
      else console.error(error.message)
    } finally { busy = false }
  })
  server.listen(port, '127.0.0.1', () => {
    origin = `http://127.0.0.1:${server.address().port}`
    console.log(`모찌 컷 편집기 · ${id.toUpperCase()} · ${origin}`)
  })
  return server
}

if (require.main === module) {
  try { start(process.argv[2]) }
  catch (error) { console.error(error.message); process.exitCode = 1 }
}
module.exports = { start }
