const $ = (s) => document.querySelector(s);
const YN = [['no', 'Tidak'], ['yes', 'Ya']];
const NA = [['normal', 'Normal'], ['abnormal', 'Abnormal']];
const PN = [['notpresent', 'Tidak ada'], ['present', 'Ada']];
const GROUPS = {
  'Identitas & tekanan darah': [['age', 'Umur (tahun)'], ['bp', 'Tekanan darah (mm/Hg)']],
  'Urine': [['sg', 'Berat jenis (1,005–1,025)'], ['al', 'Albumin (0–5)'], ['su', 'Gula urine (0–5)'], ['rbc', 'Sel darah merah urine', NA], ['pc', 'Sel nanah', NA], ['pcc', 'Gumpalan sel nanah', PN], ['ba', 'Bakteri', PN]],
  'Darah': [['bgr', 'Gula darah acak (mg/dL)'], ['bu', 'Urea (mg/dL)'], ['sc', 'Kreatinin (mg/dL)'], ['sod', 'Natrium (mEq/L)'], ['pot', 'Kalium (mEq/L)'], ['hemo', 'Hemoglobin (g/dL)'], ['pcv', 'PCV (%)'], ['wc', 'Sel darah putih (/µL)'], ['rc', 'Sel darah merah (juta/µL)']],
  'Riwayat & gejala': [['htn', 'Hipertensi', YN], ['dm', 'Diabetes', YN], ['cad', 'Jantung koroner', YN], ['appet', 'Nafsu makan', [['good', 'Baik'], ['poor', 'Buruk']]], ['pe', 'Bengkak kaki', YN], ['ane', 'Anemia', YN]],
};
const LABEL = {};
const form = $('#form');
for (const [title, fields] of Object.entries(GROUPS)) {
  const set = form.appendChild(document.createElement('fieldset'));
  set.innerHTML = `<legend>${title}</legend><div class="fields">` + fields.map(([id, text, opts]) => {
    LABEL[id] = text.split(' (')[0];
    const input = opts
      ? `<select name="${id}"><option value="">Tidak diisi</option>${opts.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select>`
      : `<input name="${id}" type="number" step="any" min="0" inputmode="decimal">`;
    return `<label>${text}${input}</label>`;
  }).join('') + '</div>';
}

const normal = { age: 70, bp: 70, sg: 1.02, al: 0, su: 0, rbc: 'normal', pc: 'normal', pcc: 'notpresent', ba: 'notpresent', bgr: 110, bu: 30, sc: 0.9, sod: 141, pot: 4.3, hemo: 15, pcv: 46, wc: 7500, rc: 5.3, htn: 'no', dm: 'no', cad: 'no', appet: 'good', pe: 'no', ane: 'no' };
const PRESETS = {
  a: { age: 25, bp: 90, sg: 1.01, al: 3, su: 1, rbc: 'abnormal', pc: 'abnormal', pcc: 'present', ba: 'notpresent', bgr: 180, bu: 90, sc: 4, sod: 133, pot: 4.8, hemo: 9.5, pcv: 29, wc: 9800, rc: 3.4, htn: 'yes', dm: 'yes', cad: 'no', appet: 'poor', pe: 'yes', ane: 'yes' },
  b: normal,
  c: { age: 64, bp: 70, sg: 1.01, al: 0, su: 0, pc: 'normal', pcc: 'notpresent', ba: 'notpresent', bgr: 107, bu: 15, hemo: 12.8, pcv: 38, htn: 'no', dm: 'no', cad: 'no', appet: 'good', pe: 'no', ane: 'no' },
};

let request = 0;
function reset() {
  request++;
  $('#verdict').textContent = 'Menunggu data';
  $('#fill').style.width = '0';
  $('#p0').textContent = $('#p1').textContent = '–';
  $('#note').textContent = 'Tekan tombol prediksi setelah mengisi data.';
  $('#why').innerHTML = '';
  dispatchEvent(new CustomEvent('verdict', { detail: null }));
}
form.addEventListener('input', reset);
document.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => {
  form.reset();
  for (const [k, v] of Object.entries(PRESETS[b.dataset.preset] || {})) form.elements[k].value = v;
  reset();
}));

const pct = (p) => (p > 0.9999 ? '>99,99' : p < 0.0001 ? '<0,01' : (p * 100).toFixed(2).replace('.', ',')) + '%';
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  reset();
  const id = request;
  $('#verdict').textContent = 'Menghitung…';
  try {
    if ([...form.querySelectorAll('input')].some((i) => i.validity.badInput)) throw new Error('Ada kolom angka yang tidak valid');
    const res = await fetch('/api/predict', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const out = await res.json();
    if (id !== request) return;
    if (!res.ok) throw new Error(out.error);
    const ckd = out.label === 'ckd';
    $('#verdict').textContent = ckd ? 'Terindikasi ginjal kronis (CKD)' : 'Tidak terindikasi CKD';
    $('#fill').style.width = `${out.proba.ckd * 100}%`;
    $('#fill').style.background = ckd ? '#ff5d52' : '#2fd3a5';
    if (!ckd) $('#fill').style.width = `${out.proba.notckd * 100}%`;
    $('#p0').textContent = pct(out.proba.notckd);
    $('#p1').textContent = pct(out.proba.ckd);
    $('#note').textContent = (out.kosong.length ? `${out.kosong.length} dari 24 kolom kosong, diisi otomatis. ` : '') + 'Angka keyakinan Naive Bayes cenderung terlalu tinggi. Ini bukan diagnosis.';
    $('#why').innerHTML = out.pengaruh.map((p) => `<li><span>${LABEL[p.fitur]}</span><span>condong ${p.nilai > 0 ? 'CKD' : 'sehat'}</span></li>`).join('');
    dispatchEvent(new CustomEvent('verdict', { detail: ckd }));
  } catch (err) {
    if (id !== request) return;
    $('#verdict').textContent = 'Belum bisa diprediksi';
    $('#note').textContent = err instanceof TypeError || err instanceof SyntaxError ? 'Server tidak merespons. Jalankan lewat server.py atau Vercel.' : err.message;
  }
});

const seen = new IntersectionObserver((list) => list.forEach((x) => {
  if (!x.isIntersecting) return;
  x.target.classList.add('in');
  const n = x.target.querySelector('[data-count]');
  if (n && !n.dataset.done) {
    n.dataset.done = 1;
    const start = performance.now(), end = +n.dataset.count;
    const step = (t) => { const k = Math.min(1, (t - start) / 1200); n.textContent = (end * (1 - (1 - k) ** 3)).toFixed(1).replace('.', ','); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}), { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => seen.observe(el));

const cursor = $('#cursor');
addEventListener('pointermove', (e) => {
  cursor.style.left = `${e.clientX}px`;
  cursor.style.top = `${e.clientY}px`;
  cursor.classList.toggle('hot', !!e.target.closest?.('a,button,input,select'));
});

import('./scene.js').catch((err) => console.warn('Animasi 3D tidak tersedia:', err));
