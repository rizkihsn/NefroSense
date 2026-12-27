# TUgas Akhir Pertemuan 12 | NefroSense: Prediksi Penyakit Ginjal Kronis (Gaussian Naive Bayes)
Rizki Hasan Fauzi · 301240071 · Teknik Informatika UNIBBA

## Isi
- `notebook/`  : notebook `.ipynb`, dataset, dan folder `hasil/` (grafik, metrik, model)
- `web/`       : aplikasi (HTML/CSS/JS + Three.js, API Python), tanpa Streamlit

## 1. Notebook di VS Code
Pasang ekstensi **Python** dan **Jupyter**, lalu di terminal:

    cd notebook
    py -m pip install pandas numpy matplotlib seaborn scikit-learn joblib ipykernel

Buka file `.ipynb`, pilih kernel Python, klik **Restart**, lalu **Run All**.
Folder `hasil/` diperbarui dan `web/api/model.json` ikut ditulis ulang.
Di Google Colab: unggah notebook dan `kidney_disease.csv`, lalu Run all.

## 2. Menjalankan web di komputer

    cd web
    py lokal.py

Buka http://localhost:8000. Jangan membuka `index.html` langsung (klik dua kali).

## 3. Deploy ke Vercel
1. Push seluruh folder ini ke GitHub.
2. Vercel → Add New → Project → pilih repositorinya.
3. **Root Directory: `web`** (wajib). Framework Preset: **Other**. Build Command dikosongkan.
4. Deploy, lalu coba tombol "Pasien A" dan "Prediksi sekarang".
https://nefro-sense.vercel.app/ 

File yang dibutuhkan Vercel sudah ada: `vercel.json`, `api/predict.py`, `api/model.json`.

## Catatan
- API menghitung Gaussian Naive Bayes dari parameter model di `model.json`, jadi server tidak memerlukan scikit-learn.
  Hasilnya sudah dicocokkan dengan scikit-learn pada 400 data.
- Font diambil dari Google Fonts (perlu internet); Three.js sudah disertakan (lisensi MIT).
- Simulasi tugas kuliah, bukan alat diagnosis.
