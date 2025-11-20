# AlaDoc Pink - Demo

## Setup
1. clone/copy project
2. `npm install`
3. buat file `.env` berdasarkan `.env.example` jika perlu
4. `npm start`
5. buka `http://localhost:3000`

## Notes
- Data disimpan in-memory (tidak permanen). Restart server = data hilang.
- Untuk demo "pakai AI": isi OPENAI_API_KEY di `.env` agar endpoint `/api/ai/suggest` meneruskan ke OpenAI. Jika tidak, server mengembalikan jawaban mock.
- Realtime chat: menggunakan socket.io. Untuk testing buka dua browser/inkognito dan login sebagai user berbeda lalu buka "Consult".
