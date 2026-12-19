# Findings: Secret Fredrick vs DrawNames (Dec 19, 2026)

## Our app today (`127.0.0.1:4321`)
- **Landing** looks polished but playful: rounded Fredoka type, floating glass chips ("Shilo joined from Kochi", "Draw sealed", "Receipt …"), a large "Join a group" card competing with "Start a group". Several reds on one screen.
- **Onboarding is the weak spot.** "Start a group" goes **straight to a sign-in wall** (`/signin?next=/create`) before the user has done anything. `/create` and `/g/dashboard` also redirect there when signed out. The demo password link ("Demo account? Use a password instead") is visible to everyone.
- **The 3D model isn't used.** `/fredrick/Fredrick.glb` is served (200, `model/gltf-binary`), but no page references it. The landing hero is the flat SVG Fredrick.
- I couldn't see the signed-in dashboard: this Chrome isn't signed in to the app, and I didn't enter a password. The dashboard changes in the prompt follow your description: members should see only the invite QR or their person.

## DrawNames (`drawnames.in/secret-santa-generator`)
Their wizard is 8 steps, each a single short question in a small card beside a friendly illustration, with a progress bar of gift boxes:
1. What's your name? (+ "Include me (the organiser) in the draw", on by default)
2. Who are you drawing names with? (3 name fields + "Add names later": you can skip)
3. "You decide when to draw names": reassurance that exclusions and names can change until then
4. What are you celebrating? (Secret Santa / Christmas / New Year's Eve / Diwali…). **Choosing one re-themes the illustration and prefills the name "Secret Santa 2026".**
5. When? (three date chips + Other)
6. How much should people spend? (₹2,000 / ₹1,500 / ₹1,000 / ₹500 / ₹200 / Other)
7. A message for the group (prefilled, editable)
8. **What's your email?** Asked last, to "confirm your celebration". I stopped here without submitting.

Other details: they ask for marketing-cookie consent up front, and their account sign-in is an email code or Google / Facebook / Apple.

## What we're borrowing
- **Ask for email last.** People commit after they've invested in setup.
- **One question per screen**, with sensible prefills and chips instead of free typing.
- **Escape hatches** ("Add names later") so nothing blocks progress.
- **Reassurance copy** at the moment of doubt.

## What we keep that they don't have
The organiser can't see pairs, explained impossible draws, one-slip dropout repair, a fairness receipt, a QR lobby, and a 3D host.
