# NicEdu

[Open NicEdu](https://biopfizer.github.io/booktick/) · [Print a draft permission form in Malay and English](https://biopfizer.github.io/booktick/permission.html)

A teacher or tutor uses NicEdu to track paper homework. Pupils need no app or account. The original Pages address and QR format are retained for existing classes.

## Get started

1. Tap **Class 3A → Set up my class**. Use a class label and the count of pupils whose work you have permission to track. Set a password. The sample class is temporary.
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
- Real classes are encrypted locally using Web Crypto, PBKDF2 and AES-GCM. There is no cloud sync, server login or password recovery. Use a trusted device and a single tab. Lock the workspace in the profile menu. Access is controlled by the local password. The public demo does not verify teacher credentials.
- Use **Profile → Save encrypted backup** regularly. Keep the file and password separate. Clearing site data, private browsing, browser eviction or losing the device may remove local records. To move devices, restore the backup on the destination. Restoring replaces the destination workspace.
- The old local vault and encrypted backups can be opened. Legacy names appear as editable display names. Clear them under Students → Edit names to return to codes. QR IDs stay unchanged. Check old labels for printed names before reuse.
- No analytics or pupil data uploads are built in. The host serves static files. Review the hosting origin, device controls, data sharing and service-provider arrangements with the organisation before a deployment with real data.

## Development

Use Node.js 24 and run `npm ci` followed by `npm run dev`. Camera access needs HTTPS or localhost. Build with `npm run build`.

Install Playwright browsers with `npx playwright install chromium webkit` and run `npm test`. Set WEBKIT=1 for WebKit or BROWSER_CHANNEL=chrome for Chrome. APP_URL can target a deployed copy. Tests use isolated browser contexts with artificial data.

GitHub Pages builds from main using the repository workflow.
