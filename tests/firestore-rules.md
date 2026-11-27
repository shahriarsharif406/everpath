# Firestore rules checks (run with the emulator on a machine that has Java)
`npx firebase emulators:exec --only firestore "npx vitest run tests/rules"` after adding @firebase/rules-unit-testing.
Cases the rules in firestore.rules must satisfy:
1. Anonymous or signed-out create -> denied. 2. Owner create with expiry <= 7 days -> allowed. 3. Expiry 8 days -> denied.
4. Extra field in the document -> denied. 5. get before expiry (any client) -> allowed. 6. get after expiry -> denied.
7. list/query on /shares -> denied. 8. update -> denied. 9. delete by non-owner -> denied; by owner -> allowed. 10. any other path -> denied.
Status: not run in this environment (no emulator/Java). Rules were reviewed by hand only.
