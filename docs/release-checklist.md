# Release checklist

Used before tagging a release. v0.1.0-alpha is done only when a brand-new user
succeeds at all 22 scenarios of `docs/product-spec.md` §10 on a **fresh
Windows** machine and a **fresh Arch Linux** machine, with the builds from CI
(not local builds).

## 1. Get the build

1. On GitHub: **Actions → Release → Run workflow** on `main`.
2. Download the `zlijanote-windows` and `zlijanote-linux` artifacts.
3. On Windows: run `ZlijaNote_*_x64-setup.exe`. It is not code-signed, so
   SmartScreen may warn: **More info → Run anyway**.
4. On the Arch machine: `chmod +x ZlijaNote_*.AppImage`, then run it.
   If it does not start, install `fuse2` (AppImages need it) and try again.

## 2. Scenarios

Copy this list into the release issue once per platform and tick each one.
Write down anything surprising, even when the scenario passes.

- [ ] 1. Installs the app on Windows or Arch Linux and opens it successfully
- [ ] 2. Chooses a Workspace on first run
- [ ] 3. Creates a new Project with a name and optional banner
- [ ] 4. Creates an empty Note in HTML format
- [ ] 5. Drags a Heading, Paragraph, Card, Image, and Checklist to the Canvas
- [ ] 6. Reorders an element inside a Container using drag-and-drop
- [ ] 7. Selects an element and sees its breadcrumb
- [ ] 8. Changes color, padding, and border-radius from the Inspector; the change
      is saved as a CSS class
- [ ] 9. Opens HTML mode and adds content manually
- [ ] 10. Opens CSS mode and adds styles manually
- [ ] 11. Sees the changes in Preview, directly or after safe save
- [ ] 12. Adds unsupported HTML: a warning appears and their code is not deleted
- [ ] 13. Writes invalid CSS: gets a clear error and the previous version is not
      lost
- [ ] 14. Adds an image from file picker or clipboard inside an Image block
- [ ] 15. Saves a note, closes the app, opens it, and the note appears as it was
- [ ] 16. Finds a note via title search
- [ ] 17. Adds tags and pins a note
- [ ] 18. Deletes a note and restores it from Trash
- [ ] 19. Creates a local Backup of the Project
- [ ] 20. Opens the `.html` file outside the app in a browser and sees the core
      content correctly
- [ ] 21. No note can execute JavaScript or access device files
- [ ] 22. The app is built as a Windows installer and an AppImage, and works on
      another Windows and Linux machine

Quick checks for 21: put `<script>alert(1)</script>` and
`<img src=x onerror="alert(1)">` in HTML mode. Saving must be refused with line
numbers, and Preview must show no alert.

## 3. Release

1. Fix anything that failed, and run the workflow again.
2. Move `## [x.y.z] - Unreleased` in `CHANGELOG.md` to today's date.
3. Tag the release: `git tag vX.Y.Z` on `main`, then `git push origin vX.Y.Z`.
   The workflow builds both again and creates a **draft** release with the
   Windows installer, the AppImage, `SHA256SUMS`, and the CHANGELOG section as
   notes.
4. Read the draft on GitHub and click **Publish**.
5. Update `ROADMAP.md`: mark the milestone done.
