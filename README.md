# BookTick

BookTick helps a teacher collect paper homework and exercise books. Students need only their printed QR labels.

## Classroom routine

1. Open the class picker and choose **Set up my class**. The sample class is for practice and lasts for the current tab.
2. Enter the class name and one student per line. Choose a teacher password.
3. From **Students**, print QR labels. Use the same student label on each of their books or worksheets.
4. Choose **New homework**, then set the title, subject and due date. Verify the selected class and assignment before collecting books.
5. Select **Scan homework**. Start the camera, upload a photo of a QR code, or find a student by name.
6. Swipe or select the outcome. Confirm physical chops after you stamp the book.

| Gesture | Review | Total earned |
| --- | --- | --- |
| Left | Submitted, awaiting review | 1 |
| Up | Completed | 1 |
| Right | All correct | 2 |

Unsubmitted students stay on the missing list. The app calculates lateness at first submission after the local due day. Tap the timing switch to override it. Late work earns the same chops. A confirmed chop stays on record if you regrade a book. Use the **Chops to give** filter to find outstanding stamps. A purple dot next to a reward marks a pending physical chop.

## Storage

The public site contains fictional examples. A teacher workspace is password protected on one browser profile. It uses Web Crypto with PBKDF2 and AES-GCM to encrypt local records. There are no student accounts, server logins, cloud synchronization or password recovery. QR codes encode a random student ID. Camera frames and student records stay in the browser.

Use a trusted device and one tab at a time. Lock the workspace from the teacher avatar when finished. Download an encrypted backup regularly. Restoring a backup replaces the current workspace. Browser storage can be lost when clearing site data or leaving private browsing. This prototype does not verify school affiliation.

## Development

With Node.js 24, run `npm ci`, then `npm run dev`. For a production build use `npm run build`. Camera access requires HTTPS or localhost.

Run `npx playwright install chromium`, then `npm test`. Set BROWSER_CHANNEL to chrome to use an installed Chrome browser. Set APP_URL to run the same isolated browser checks against a deployment.

GitHub Pages serves the build from the main branch via the included workflow.

