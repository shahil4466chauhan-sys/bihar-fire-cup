# Bihar Fire Cup (Free Fire tournament website)

Registration, slot counter, slot lookup, live leaderboard aur organizer panel, sab ek hi project mein.
Koi `npm install` nahi chahiye. Sirf Node.js 18 ya naya chahiye (https://nodejs.org).

## VS Code mein chalane ke steps
1. Is folder ko VS Code mein kholo (File > Open Folder).
2. Terminal kholo (Terminal > New Terminal).
3. Ye command chalao:

   Windows (PowerShell):
   ```
   $env:ADMIN_PASSWORD="apna-password"; node server.js
   ```
   Mac / Linux:
   ```
   ADMIN_PASSWORD="apna-password" node server.js
   ```
4. Browser mein kholo: http://localhost:3000

## Pehle ye 2 cheezein badlo
- **Admin password:** upar command mein `ADMIN_PASSWORD` set karo. Na karo to default `admin123` chalega, jo bahut kamzor hai.
- **WhatsApp number:** `public/index.html` mein `ORGANIZER='919999999999'` dhundo aur apna number daalo (91 ke saath).

## Organizer panel
Page ke sabse neeche "Organizer login" par click karo aur password daalo.
Wahan se teams ki list, UTR aur payer ka naam dikhega, Paid ka tick laga sakte ho, room ID/password bhej sakte ho, aur match ka result daal sakte ho.
Team ke saamne **Edit** (galat details theek karna) aur **Delete** (team hatana) ke buttons hain. Delete karne par us team ke results hat jate hain aur baaki teams ke slot number aage-peeche ho sakte hain.
Sabse neeche **Naya tournament shuru karo** hai: RESET likhkar dabane se saari teams aur results hat jate hain. Pehle `data.json` ka backup le lo.

## Files
- `server.js`: backend. Data `data.json` mein save hota hai (pehli registration par apne aap ban jata hai).
- `public/index.html`: poori website.
- `public/qr.png`: aapka PhonePe QR. Badalna ho to isi naam se nayi image rakh do.

## Zaroori baatein
- `data.json` mein players ke phone number aur UTR hote hain. Ise kisi ko share mat karo aur GitHub par upload mat karo.
- `localhost:3000` sirf aapke computer par chalta hai. Same Wi-Fi ke phone par dikhane ke liye computer ka IP use karo (jaise `http://192.168.x.x:3000`).
- Sabko internet par dikhane ke liye server ko kisi hosting par chalana padega (jaise Render ya Railway). Wahan `ADMIN_PASSWORD` environment variable zaroor set karo.
- Payment automatic verify nahi hota. Aap UTR dekhkar apni UPI app se match karte ho.
