# Nano টেস্টারকে কীভাবে দেবেন (রাতের জন্য)

## ধাপ ১ — এখনই পাঠাতে পারেন (Firebase ছাড়া)
`everpath-tester.zip` ফাইলটি বন্ধুকে পাঠান (WhatsApp/Drive)। সাথে এই বার্তা:
> "unzip করে Windows-এ `start.bat` (Mac/Linux-এ `./start.sh`) চালাও। Chrome-এ nano-check পাতা খুলবে। ভেতরের README.md-এর ধাপগুলো ধরে বোতামগুলো চাপো। শেষে 'Copy report' চেপে রিপোর্ট আর `chrome://on-device-internals`-এর স্ক্রিনশট আমাকে পাঠাও।"

এতে প্রমাণ হবে: Nano চলে কি না, JSON ফরম্যাট ঠিক থাকে কি না, অফলাইনে চলে কি না, কত ms লাগে। Firebase বা অ্যাকাউন্ট লাগে না।

## ধাপ ২ — পুরো অ্যাপের হাইব্রিড টেস্ট (Firebase সেটআপের পর)
১. `.env`-এ Firebase কনফিগ বসান এবং ডেমোর জন্য `VITE_DEMO_APPROVE_PACK=true` দিন (না দিলে প্যাক যাচাই না হওয়ায় AI বন্ধ থাকবে। অ্যাপে লাল ডেমো ব্যানার দেখাবে, এটা ইচ্ছাকৃত)।
২. দুটি উপায়ের একটি:
   - **সেরা:** `npm run build && firebase deploy --only hosting,firestore:rules` করে হোস্টিং URL পাঠান। reCAPTCHA v3 কী-তে এই ডোমেইন যোগ করা থাকতে হবে, আর Authentication > Authorized domains-এও।
   - **বিকল্প:** `bash scripts/make-tester-pack.sh` চালিয়ে নতুন zip পাঠান। তখন reCAPTCHA কী-তে `localhost` সাময়িকভাবে যোগ করতে হবে (টেস্ট শেষে মুছে দিন)।
৩. টেস্টারকে README.md-এর ধাপ ৩ করতে বলুন (AI connection test, ONLY_ON_DEVICE / ONLY_IN_CLOUD, অফলাইন, unsafe injection) এবং পুরো স্ক্রিন রেকর্ড করতে বলুন। এটাই ভিডিওর ON_DEVICE প্রমাণ (P1–P3)।

## ফেরত পেয়ে কী করবেন
রিপোর্ট ও ভিডিও আমাকে দিন। আমি README-এর Limitations ও Devpost টেক্সট হালনাগাদ করব, আর কিছু ব্যর্থ হলে ঠিক করব। যদি Nano `unavailable` আসে, ভিডিওতে "on-device প্রমাণ নেই" না লিখে সৎভাবে সেটাই লেখা হবে এবং ক্লাউড রুট দেখানো হবে।

## আপনার নিজের বাকি কাজ (টেস্টারের আগে/সাথে)
- Firebase: Anonymous + Google সাইন-ইন, Firestore, rules deploy, AI Logic চালু, App Check (reCAPTCHA v3), Remote Config প্যারামিটার (`config/router.defaults.json` থেকে)। বিস্তারিত: docs/SETUP-BN.md।
- প্যাকের ধাপগুলো সরকারি সোর্স দেখে যাচাই করে `approved` করা (ডেমোর জন্য না করলেও চলবে, কিন্তু জমা দেওয়া সংস্করণে করা ভালো)।
- GitHub রেপো খুলে আমাকে নাম দিন, আমি কোড পুশের কমান্ড দেব।
