import React from 'react';
import { CONTACT_EMAIL } from './contact';

/**
 * Privacy Policy · Terms of Service, English translation of legal.ko.js (same sections in the same order).
 * The Korean original prevails — when legal.ko.js changes, update this file too.
 */
export const EFFECTIVE = 'December 18, 2026';

/** Shown at the top of the English pages only */
export const NOTICE = {
  text: 'This English version is a translation provided for convenience. If it differs from the Korean original, the Korean version applies.',
  original: 'Read the Korean original',
};

export const PRIVACY = {
  title: 'Privacy Policy',
  intro: <>ASMR Block (the &lsquo;Service&rsquo;) collects only the information it needs for you to build and listen to your own ASMR combos, and handles it as described below.</>,
  sections: [
    {
      title: 'Information we collect',
      body: (
        <ul>
          <li><b>Sign-up</b>: email, password (stored in a form no one can read), nickname</li>
          <li><b>Try the beta now</b>: a guest account the Service creates for you (a random email, password and nickname). These account details are saved in your browser (or on your device in the app). If you add your email, we receive the same details as a sign-up</li>
          <li><b>Information created as you use the Service</b>: combos you make, blocks you collect, listening history (when you played which block or combo), the sounds, videos and photos you upload with their titles, descriptions and recording locations, feedback and reports you send with any contact details you include, and the language you choose</li>
          <li><b>Sleep log</b>: your answer to &lsquo;Did you sleep well last night?&rsquo; the morning after a night with a combo on (answering is optional) and how long you listened that night. We use it only for picks for you and Tonight&rsquo;s mix, and delete it if you delete your account</li>
          <li><b>Sound requests</b>: the line you post on the request board, the trigger you pick and the requests you tapped &lsquo;Me too&rsquo; on. The request text and your nickname are <b>visible to everyone</b> (who tapped &lsquo;Me too&rsquo; is not shown). You can delete your own requests at any time</li>
          <li><b>Invites and wishlist</b>: your invite code, whose invite code you entered, the welcome and invite coins you received, and the blocks you saved to your wishlist. We use them only to give coins and show your wishlist</li>
          <li><b>Follows, tingle marks and the tingle test</b>: the creators you follow, the &lsquo;Got tingles&rsquo; marks you tap while listening (which block and when) and your answers in the tingle test. We use them for new-block notifications and picks for you. Creators see only follower and tingle counts, not who tapped. If you delete your account we delete your follows and test answers, and tingle marks remain only as anonymous counts</li>
          <li><b>Bedtime reminder (app)</b>: if you turn it on, the time you pick is stored only on your phone and your phone shows the reminder. It is not sent to our server</li>
          <li><b>Creator profile</b>: the one-line intro, links (up to 3) and profile photo you add. They are <b>visible to everyone</b> on your creator page. You can change or remove them at any time</li>
          <li><b>Phone notifications (app)</b>: if you turn on &lsquo;Also on my phone&rsquo;, the phone address for notifications (push token) and device type. We use them only to send your notification updates to that phone, and delete them when you turn it off, sign out or delete your account</li>
          <li><b>Error logs</b>: when a screen freezes or an error happens, the error details, the page you were on, the browser or app version and, if you were signed in, whose account it happened to. We use them only to fix problems and delete them if the error doesn&rsquo;t happen again for 30 days</li>
          <li><b>Coin top-ups and Coin Pass (once open)</b>: when you buy coins or subscribe to Coin Pass in the app, the purchase confirmation number and product from Google Play or the App Store, and for a subscription its status (renewing, canceled, end date). We use them to check that the payment is real, that the same payment isn&rsquo;t added twice, and to add coins for each renewed month. We never receive payment details such as card numbers, and we delete subscription records when you delete your account</li>
          <li><b>App ads (once on)</b>: if Google ads (AdMob) are turned on in the ad space on the app&rsquo;s home screen, Google receives device information such as your device&rsquo;s advertising ID, plus which ads you saw and tapped, directly, to show and count ads. In places such as Europe we ask for your consent first, and on iPhone you only get personalized ads if you choose &lsquo;Allow tracking&rsquo;. We never put ads on the listening screen, and the website has no ads</li>
          <li><b>The line you write for Tonight&rsquo;s mix</b>: words such as &lsquo;reading in a café on a rainy day&rsquo;. We use them to stack the mix, and they are kept only as that mix&rsquo;s description (deleted when you delete the mix)</li>
          <li><b>Information created automatically when you connect</b>: access logs such as your IP address and browser type</li>
        </ul>
      ),
    },
    {
      title: 'How we use it',
      body: (
        <ul>
          <li>Logging in and managing your account</li>
          <li>Building, saving and playing combos; the Block Shop and your block box</li>
          <li>Reviewing uploaded blocks (admin approval) and showing who made them</li>
          <li>Statistics such as &lsquo;Trending&rsquo;, and improving the Service</li>
          <li>Replying to your feedback and preventing abuse</li>
        </ul>
      ),
    },
    {
      title: 'How long we keep it, and deletion',
      body: (
        <ul>
          <li>We keep your account information <b>until you delete your account</b>.</li>
          <li>When you delete your account, we delete your combos and erase your email and nickname so you can no longer be identified. Listening history and collected blocks remain only in statistics, in a form that can&rsquo;t identify you.</li>
          <li>Blocks you uploaded may already be in other people&rsquo;s block boxes, so they may stay under the name &lsquo;Deleted user&rsquo;. If you want them removed, contact us at the address below.</li>
          <li>A beta guest account can only be reopened in the same browser or device. If you clear your browser data you can&rsquo;t get back in (once you add your email in &lsquo;My account&rsquo;, it works like any signed-up account). If you want it deleted, open the guest account and choose &lsquo;My account → Delete account&rsquo;.</li>
        </ul>
      ),
    },
    {
      title: 'Sharing with others',
      body: <p>We <b>do not give or sell</b> your information to other companies or people. The only exception is a formal request made under the law, for example by law enforcement.</p>,
    },
    {
      title: 'Service providers (processing and transfer abroad)',
      body: (
        <ul>
          <li><b>Cloudflare, Inc. (USA)</b>: domain, secure connections (https) and server connection. When you visit the site, access logs (such as your IP address) pass through Cloudflare&rsquo;s network.</li>
          <li><b>jsDelivr (font delivery)</b>: access logs may be sent when the site&rsquo;s fonts load.</li>
          <li><b>Expo (650 Industries, Inc., USA)</b>: if you turn on phone notifications, the notification text and your phone&rsquo;s push token pass through Expo&rsquo;s notification service to Google (Android) or Apple (iPhone) notification servers.</li>
          <li><b>Google LLC · Apple Inc. (USA)</b>: when you buy coins or subscribe to Coin Pass in the app, Google Play or the App Store handles the payment, and we ask them to confirm the payment and subscription status using the confirmation number.</li>
          <li><b>Google LLC (USA, AdMob)</b>: if ads are turned on in the app, Google picks and shows them. Google then receives device and ad information directly, under Google&rsquo;s own privacy policy. You can turn off personalized ads with &lsquo;Ad privacy settings&rsquo; in the app&rsquo;s help (shown only where consent is asked) or in your phone&rsquo;s settings.</li>
          <li><b>Anthropic, PBC (USA)</b>: when AI is on, AI (Claude) reads the line you write for Tonight&rsquo;s mix and picks matching triggers. Only your words are sent, never account details such as your email or nickname.</li>
          <li>Account information and uploaded files are stored on servers managed by the operator (Republic of Korea).</li>
        </ul>
      ),
    },
    {
      title: 'Browser storage and cookies',
      body: <p>We save your login, your beta guest account details, the language you choose and, if you came through an invite link, the invite code (removed as soon as you log in, kept 7 days at most) in <b>browser storage (localStorage)</b>. The website doesn&rsquo;t use advertising or tracking cookies. Cloudflare may use cookies that are strictly necessary for security.</p>,
    },
    {
      title: 'Your rights',
      body: (
        <ul>
          <li>You can view and edit your information at any time (&lsquo;My account&rsquo;).</li>
          <li>You can delete your account at any time (&lsquo;My account → Delete account&rsquo;).</li>
          <li>For any other request to access, correct, delete or stop processing your information, contact us at the address below. We&rsquo;ll handle it promptly.</li>
        </ul>
      ),
    },
    {
      title: 'Children under 14',
      body: <p>Please don&rsquo;t sign up if you are under 14. If we learn that we have information from someone under 14, we will delete it.</p>,
    },
    {
      title: 'How we keep it safe',
      body: (
        <ul>
          <li>Passwords are stored in a form no one can read (a cryptographic hash).</li>
          <li>All connections are encrypted with https.</li>
          <li>Admin features are available only to admin accounts.</li>
        </ul>
      ),
    },
    {
      title: 'Privacy officer',
      body: (
        <>
          <p>ASMR Block operator · <a href={`mailto:${CONTACT_EMAIL}`} className="text-lamp-text">{CONTACT_EMAIL}</a></p>
          <p>In Korea, you can also contact the Personal Information Infringement Report Center (dial 118, privacy.kisa.or.kr).</p>
        </>
      ),
    },
    {
      title: 'Changes',
      body: <p>If this policy changes, we&rsquo;ll announce it on the site before the change takes effect.</p>,
    },
  ],
};

export const TERMS = {
  title: 'Terms of Service',
  intro: <>Please read these terms before using ASMR Block (the &lsquo;Service&rsquo;). By signing up or tapping &lsquo;Try the beta now&rsquo;, you agree to these terms.</>,
  sections: [
    {
      title: 'The Service',
      body: <p>A service where you pick ASMR sound blocks you like, put them together into your own combos and listen to them. It is currently a <b>free beta</b>.</p>,
    },
    {
      title: 'Accounts',
      body: (
        <ul>
          <li>You can sign up with an email address, or during the beta use a guest account without signing up.</li>
          <li>A guest account is saved only in that browser or device, so you can&rsquo;t get back in after clearing your browser data, or from another device. Add your email and a password in &lsquo;My account&rsquo; and it becomes your own account, just as it is.</li>
          <li>You are responsible for your own account. Don&rsquo;t use anyone else&rsquo;s account.</li>
        </ul>
      ),
    },
    {
      title: 'Because this is a beta',
      body: (
        <ul>
          <li>Features and design change often, and the Service may be briefly unavailable for maintenance or outages.</li>
          <li>Before the official launch we may need to clean up data from the beta. If so, we&rsquo;ll let you know in advance.</li>
        </ul>
      ),
    },
    {
      title: 'Uploading blocks (creators)',
      body: (
        <ul>
          <li>Only upload sounds, videos and photos that <b>you recorded yourself or have the right to use</b>. Don&rsquo;t upload other people&rsquo;s music, videos or voices without permission.</li>
          <li>You keep the rights to the blocks you upload. However, you allow the Service to store and convert them (for example, evening out the volume or making videos smaller) and to show them so that others can listen to them, collect them and use them in combos.</li>
          <li>Uploaded blocks become public after an admin reviews them. If there is a problem, we may send them back with a reason or take them down.</li>
        </ul>
      ),
    },
    {
      title: 'Sharing combos',
      body: <p>If you save a combo as &lsquo;Public&rsquo;, others can listen to it and copy it into their own combos with &lsquo;Save all&rsquo;.</p>,
    },
    {
      title: 'Coins and paid blocks',
      body: (
        <>
          <p>There is no payment feature yet. When coin top-ups and purchases open, we&rsquo;ll update these terms and let you know in advance.</p>
          <p>Welcome coins for your first combo and invite coins are <b>bonus coins</b> given by the Service. They can&rsquo;t be exchanged for money or refunded. Coins obtained by gaming an event, such as making several accounts to collect invite coins, may be taken back.</p>
          <p><b>Coin Pass (once open)</b>: with a monthly subscription in the app, you get coins for each month that is paid. Google Play or the App Store renews and charges the subscription automatically every month. You can cancel anytime in the store&rsquo;s subscription settings, and the month you already paid for stays active until it ends. Refunds follow the store&rsquo;s rules: coins for a refunded month are removed, and if you already spent them, the next coins you receive go toward paying them back first. Deleting your account doesn&rsquo;t cancel the store subscription, so please cancel it first.</p>
        </>
      ),
    },
    {
      title: 'What you must not do',
      body: (
        <>
          <ul>
            <li>Upload anything illegal, or anything obscene, violent or hateful</li>
            <li>Infringe anyone&rsquo;s copyright, image rights or personal information</li>
            <li>Create accounts in bulk with automated programs, or put excessive load on the servers</li>
            <li>Deceive the Service or get in the way of other people using it</li>
            <li>Post ads, spam or posts that harass others on the request board</li>
          </ul>
          <p>If this happens, we may remove the content or restrict your use of the Service.</p>
        </>
      ),
    },
    {
      title: 'Liability',
      body: <p>While we offer the Service as a free beta, we do our best to keep it running and your data safe, but we can&rsquo;t be responsible for outages or data loss that aren&rsquo;t caused intentionally or by gross negligence on the operator&rsquo;s part. Please keep your important original recordings somewhere else too.</p>,
    },
    {
      title: 'Leaving',
      body: <p>You can stop using the Service at any time with &lsquo;My account → Delete account&rsquo;.</p>,
    },
    {
      title: 'Changes to these terms',
      body: <p>Before any change takes effect, we&rsquo;ll announce on the site what is changing and when.</p>,
    },
  ],
};
