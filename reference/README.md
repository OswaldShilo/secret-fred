# Secret Fredrick

**Secret Santa, sorted. Even from the organizer.**
A gift exchange for friends in different cities: a ₹ budget, private wishlists, smart exclusions, a QR code to join, a dropout that changes only one slip, and a receipt that proves the draw was fair. Hosted by **Fredrick**, our plush 3D Santa.

Built for WeMakeDevs **Winter Hacks** × AWS Builder Center (Dec 17–20, 2026) by team **12'oCaffeine**.

## What's in this folder

| Path | What it is |
|---|---|
| `index.html` | **The app**: a working prototype of every page (landing, scan, create, share & lobby, dashboard, join, wishlist, my Santa, receipt). The draw logic is real. |
| `idea.md` | The idea, judging strategy, page list, demo-video script, and **every design prompt** we used with ChatGPT (6.3 Astra). |
| `architecture.md` | The AWS design: EC2 + Nginx, Cognito, API Gateway, Lambda, DynamoDB. Data model, API, the algorithms, QR and lobby flow, hosting steps, security checklist. |
| `fredrick/Fredrick.glb` | The 3D Fredrick: 15 meshes, fabric materials, animations **Wave, Shh, Dance, Idle**. |
| `fredrick/Fredrick-studio.html` | Standalone 3D viewer: rotate him, switch animations, export a PNG. Opens straight from disk. |
| `design/` | Design mockups made with ChatGPT (the flat mobile flow, and the 3D Share & Lobby). |
| `vendor/` | three.js r160, GLTFLoader and qrcode-generator, kept locally so the app works offline. Licences in `vendor/LICENSES.md`. |

## Run it

The 3D model and the JavaScript modules have to be loaded over HTTP, so start a tiny local server:

```bash
cd secret-fredrick
python3 -m http.server 8080
# open http://localhost:8080
```

If you open `index.html` directly from disk instead, everything still works except the 3D model: the flat SVG Fredrick stands in.

**Test the QR with a real phone:** the QR code encodes the page's own address, so `localhost` won't open on a phone. Either deploy to EC2 (see `architecture.md`, section 7), or run the server on your laptop and open `http://<your-laptop-LAN-IP>:8080` on the laptop so the QR points to an address the phone can reach.

## Demo walkthrough (matches the video script)

1. **Landing:** type `FRND26` in "Join a group", or press **Start a group**.
2. **Start a group:** fill in three details and you land on **Share & Lobby** with a real, scannable QR. Press **"Demo: simulate a friend scanning"** a few times to watch avatars pop into the ring around Fredrick. Try **Lock group**.
3. **Continue to dashboard:** press **"Try an impossible setup"**, then **Run the draw**. Fredrick names who's stuck; tap a fix and run it again.
4. **Run the draw:** the ornament ring closes, the badge says **Valid**, and the fairness receipt appears.
5. Use **"Demo · viewing as"** (top right) to switch to Meera, open **My Santa** and tap the wax seal. Fredrick dances, confetti falls, then **Verify my slip** matches the receipt.
6. Switch back to the organizer and **remove Dev** (bin icon): "Chain retied: 1 slip updated, 0 secrets exposed." Only one member shows **Updated**.
7. **Reset demo** reloads the sample group of 8.

## Honest notes
- The prototype keeps state in your browser (`localStorage`) and simulates sign-in and other people's phones. In production the pairs live only in Lambda + DynamoDB (see `architecture.md` §4 and §10).
- The in-page **Scan QR** button needs `BarcodeDetector` (for example Chrome on Android) and HTTPS. Elsewhere, the phone's camera app or the typed code does the job.
- The early ChatGPT prompts say "Gupt Santa" (our working title). The app is now **Secret Fredrick**.
