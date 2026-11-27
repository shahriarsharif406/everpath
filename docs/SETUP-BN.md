# তোমার করণীয় (Firebase ও অ্যাকাউন্ট সেটআপ)

এগুলো তোমার নিজের অ্যাকাউন্টে করতে হবে। আমি করতে পারি না। কোড ও টেস্ট আমি চালিয়ে যাচ্ছি, তাই এগুলো সমান্তরালে করো। **Day 1-এর গো/নো-গো এখানেই নির্ভর করে।**
Firebase কনসোলের মেনুর নাম বদলাতে পারে। না মিললে কনসোলের সার্চ ব্যবহার করো।

## ১. Firebase প্রজেক্ট
1. console.firebase.google.com এ গিয়ে নতুন প্রজেক্ট খোলো (নাম: `everpath-app` বা যেকোনো)।
2. Project settings > Your apps > **Web app (</>)** যোগ করো। যে config দেখাবে তা কপি করো।
3. প্রজেক্টের রুটে `.env.local` ফাইলে `.env.example`-এর কী-গুলো বসাও। **এই ফাইল কখনো GitHub-এ দেবে না।**

## ২. Firebase AI Logic
1. Build > **AI Logic** > Get started > **Gemini Developer API** বেছে নাও। (ফ্রি Spark প্ল্যানে চলে কি না নিশ্চিত নই; কনসোল যা বলে তা দেখো।)
2. AI Logic পেজে App Check-এর অবস্থা দেখো।

## ৩. App Check (বাধ্যতামূলক)
1. google.com/recaptcha/admin এ **reCAPTCHA v3** সাইট কী বানাও। ডোমেইনে শুধু তোমার Firebase Hosting ডোমেইন দাও (`<project>.web.app`, `<project>.firebaseapp.com`)।
2. Firebase > App Check > Web app > reCAPTCHA v3 বেছে secret key বসাও। Site key `.env.local`-এর `VITE_RECAPTCHA_SITE_KEY`-এ দাও।
3. লোকাল টেস্টের জন্য App Check > Apps > Manage debug tokens থেকে একটা debug token বানাও। এটা শুধু `.env.local`-এ রাখো। **কোথাও পাবলিক করবে না।**

## ৪. Auth, Firestore, Remote Config
- Authentication: **Anonymous** ও **Google** চালু করো।
- Firestore: Production mode-এ বানাও। রুলস আমি লিখে দেব (`firestore.rules`)।
- Remote Config: পরে `config/router.defaults.json` থেকে প্যারামিটার বসাব (ঐচ্ছিক, লোকাল ডিফল্ট আছে)।

## ৫. GitHub
- নতুন **পাবলিক** রিপো খোলো (লাইসেন্স আমি দিয়ে রেখেছি: Apache-2.0)। আমি কোড লিখে দেব, তুমি পুশ করবে।

## ৬. যত তাড়াতাড়ি সম্ভব (Day 4-5-এর মধ্যে)
- একটা সমর্থিত ডিভাইস জোগাড় করো: ১৬ GB RAM ও ৪ কোরের কম্পিউটার বা ভালো GPU-র কম্পিউটারে Chrome 139+, অথবা সমর্থিত ফোন। শুধু ON_DEVICE রেকর্ডিংয়ের জন্য।

## ৭. প্যাকের তথ্য যাচাই (সবচেয়ে গুরুত্বপূর্ণ)
`src/packs/flood.v1.json`-এর প্রতিটি ধাপ এখন `pending-verification`। অফিসিয়াল সাইট (Ready.gov, BBK, CPP, Red Cross) খুলে মিলিয়ে URL বসাও, তারপর ধাপটি `approved` করো। না করলে AI ডেমোতে বন্ধ থাকবে (নিরাপত্তার জন্য)।

## নতুন ফিচারের জন্য অতিরিক্ত সেটআপ (Firebase Console)
1. Authentication > Sign-in method: **Anonymous** এবং **Google** চালু করুন (Google লাগে শেয়ার লিংকের জন্য)।
2. Firestore Database তৈরি করুন (production mode), তারপর টার্মিনালে: `npx firebase deploy --only firestore:rules`
3. Project settings থেকে Google Analytics চালু করুন এবং Measurement ID `.env`-এ `VITE_FIREBASE_MEASUREMENT_ID` এ দিন। (ব্যবহারকারী অনুমতি না দিলে কিছু যায় না।)
4. Authentication > Settings > Authorized domains এ আপনার হোস্টিং ডোমেইন যোগ করুন।
5. `firebase deploy --only hosting` বা GitHub Pages/Vercel (হ্যাকাথনের জন্য Cloudflare নয়)।
