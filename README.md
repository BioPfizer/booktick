# NicEdu

[Open NicEdu](https://biopfizer.github.io/booktick/) · [Print a draft permission form in Malay and English](https://biopfizer.github.io/booktick/permission.html)

A teacher or tutor uses NicEdu to track paper homework. Pupils need no app or account. The original Pages address and QR format are retained for existing classes.

## Get started

1. Tap **Create account**, verify your own teacher or tutor email and sign in. If you used NicEdu on this browser before accounts were added, choose **Link saved classes** and enter the original workspace password first. Otherwise, tap **Class 3A → Set up my class**. Use a class label and the count of pupils whose work you have permission to track. Demo changes are temporary.
2. Tap **Students → Print QR labels**. Put the same pupil's code on each of their books or worksheets. Use **Students → Edit names** for optional first names or nicknames. Labels contain codes only.
3. Tap **New homework**, choose a subject and category, and set the date. For example, select **English → Essay 1**. Use **+ Other** for a custom subject or category.
4. Tap **Scan** and pick an assignment. Use the camera, a QR image, or a numbered label. A scan opens the review card. Confirm chops after physically stamping the book.

| Swipe | Review | Total chops |
| --- | --- | --- |
| Left | Submitted | 1 |
| Up | Completed | 1 |
| Right | All correct | 2 |

Home lists each missing pupil code once, oldest first. Tap a row to see all its missing items. Day counts use local calendar dates. Today is separate. A late submission leaves Home, retains the late flag in Homework, and earns the same chops. Change the timing switch if needed. A purple dot marks a chop still to give.

Use **Note** on the review card for reminders or an optional page photo. Find these under **Home → Notes**. Notes do not submit work or award chops.

## Import a pupil list

1. In the demo, tap **Students → Import list** to set up a real class. In a saved class this adds new pupils. To start another class, use the class menu and choose **Import list** in class setup.
2. Tap **Scan list** or **Choose photo**. Use a clear, flat page and drag the corners around the names. Alternatively, choose **Import PDF** or **Import Excel**. For a workbook, check the sheet and name column.
3. Compare the spelling, order and count with the original. Scans can misread or skip rows. Remove extra details, add missing names and use initials for duplicates. **First names only** takes the first word of each entry. **Add page** continues the same list.
4. Tap **Use names**, confirm your permissions and choose **Save & make stickers**. Choose the pupils and copies per pupil (1–20). Print at actual size on A4, with up to 24 stickers per sheet. Match each numbered sticker to the name shown on your device.
5. Already issued codes to an unnamed class? Use **Students → Edit names → Import in code order** and verify every pairing. This reuses the codes and their homework history. Reprint lost stickers with **Print QR labels**.

Import up to 200 pupils at a time from photos, unlocked PDFs (up to 25 pages, 25 MB) or Excel files (.xlsx or .xls, up to 12 MB). Recognition is tuned for printed English and Malay in Latin script. For other scripts use Excel or a PDF with selectable text. For a multi-page PDF the app selects a name column on each page automatically.

The browser downloads the readers and language files from the same site as NicEdu. An internet connection may be needed to load them. The app processes the original list in memory on the device. It saves only the reviewed names from the list in the encrypted class, and keeps names out of the printed stickers and QR payloads. A photo or file may still be held by the camera app, file provider or device backup. Use approved devices and files containing only the information needed.

## Privacy and continuity

- New rosters use a random ID and a number. Optional display names are stored separately from QR identifiers in the encrypted workspace and included in its encrypted backups. These records are pseudonymous. Anyone who can link a code to a pupil may be able to identify them.
- Before using real work, confirm school or centre approval and any required guardian permissions. The printable form is a draft for the organisation to review. Keep completed forms offline. The in-app checkbox records the adult's confirmation, not a guardian signature.
- Keep names, faces, national IDs and sensitive details out of labels, titles, notes and photos. Capture only written work. The app resizes and re-encodes images. A camera or photo library may retain a separate copy.
- Use **Students → pupil code → Permissions** to withdraw photo permission and remove that pupil's work photos or remove all records for the code. Set a retention date with the school and remove records when due. Manage previous backups and original photos separately. Restoring an old backup can reintroduce deleted records.
- Each adult signs in online with a separate email and password. Firebase Authentication verifies email ownership. It does not check school employment. Registration is open. No pupil accounts are needed. Only authentication requests go to Firebase. Classes, photos, notes, homework and QR identifiers stay in the browser.
- On shared devices, select **Profile → Switch account** before handing over the device. Avoid saving passwords in a shared browser. NicEdu signs out after five minutes idle, on reload or when the page is hidden (except while using a native file or camera picker). Opening another account in the same browser also signals other tabs to lock. Use one tab per device.
- Local IndexedDB records use a separate slot for each Firebase UID. Web Crypto derives an AES-GCM key from the sign-in password using PBKDF2 and binds ciphertext to the UID. Sessions use memory only. Use a unique password and a trusted device. Anyone controlling the browser, its extensions or other scripts on the same origin may have access to data while unlocked. Consider a dedicated origin and managed devices before school use.
- **Forgot password?** resets the Firebase login. To open classes encrypted with a previous password, enter that previous password once after signing in. Firebase cannot recover the local encryption key. Keep your password safe.
- Use **Profile → Save encrypted backup** regularly. Keep the file and password separate. Clearing site data, private browsing, browser eviction or losing the device can remove local records. On a new device, sign into the same teacher account and select **Profile → Restore backup**. Enter the password used when the backup was saved. This replaces only that account's workspace on that browser.
- Older workspaces and backups predate accounts. Whoever knows the original password can link those records. Only link your own. Linking moves the old browser workspace into your account and preserves QR codes. Old exported files remain separately accessible with their original password. After migration, export a fresh account-bound backup.
- No analytics or pupil data uploads are built in. The host serves static files. Review the hosting origin, device controls, data sharing and service-provider arrangements with the organisation before a deployment with real data.

## Development

Use Node.js 24 and run `npm ci` followed by `npm run dev`. Camera access needs HTTPS or localhost. Build with `npm run build`.

Install Playwright browsers with `npx playwright install chromium webkit` and run `npm test`. Set WEBKIT=1 for WebKit or BROWSER_CHANNEL=chrome for Chrome. APP_URL can target a deployed copy. Tests use isolated browser contexts with artificial data. Playwright starts the Firebase Auth emulator with the Firebase CLI on port 9198 and routes authentication requests to it even when testing a deployed copy. Production uses the Firebase Web app identifiers in `src/firebase.config.json`. Never add admin credentials to this repository.

GitHub Pages builds from main using the repository workflow.
