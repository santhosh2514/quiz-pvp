import { APP_NAME, CONTACT_EMAIL } from "../../shared/rules";
import { Link } from "../lib";
import { Nav } from "../ui";

/** Says what the game stores. Keep it in step with migrations/ and src/worker/users.ts. */
export function Privacy() {
  return (
    <>
      <main className="page privacy">
        <div><h1>Privacy</h1><p className="quiet">Updated 30 December 2026</p></div>
        <p>{APP_NAME} is a two-player quiz game. We keep only what the game needs to work. There are no ads and no tracking, and we never sell your information.</p>

        <section className="card"><h2>If you play as a guest</h2>
          <p>We store the nickname and avatar you choose, along with your matches, scores, XP and streaks. You don't need to give your real name or email address.</p></section>

        <section className="card"><h2>If you sign in with Google</h2>
          <p>Google sends us your name, your email address, a link to your profile picture and an ID number for your account. We never see your Google password.</p>
          <ul>
            <li><b>Name:</b> if you're new here, your first name becomes your starting nickname. You can change it at any time.</li>
            <li><b>ID number:</b> we store it so we can recognise your account when you sign in again.</li>
            <li><b>Email address:</b> we store it with your account and use it to check who may manage the game. If you help manage it, the others who do can see your address, and one of them may have added it before you signed in. Other players never see it.</li>
            <li><b>Profile picture:</b> we don't use or store it.</li>
          </ul>
          <p>We use this information only to run your account. We don't use it for advertising or to train AI.</p></section>

        <section className="card"><h2>What other players see</h2>
          <p>Your nickname, avatar, level, match scores and place on the leaderboards. If you report a question, only the people who manage the game see your reason.</p></section>

        <section className="card"><h2>Cookies</h2>
          <p>One cookie keeps you signed in for up to 90 days, for guests as well. Another lasts up to 10 minutes while you sign in with Google. Your sound and vibration choices stay on your device.</p></section>

        <section className="card"><h2>Who handles the information</h2>
          <p>The game and its database run on Cloudflare, which also handles technical details such as your IP address to deliver the site, keep it secure and record errors. Google handles sign-in. We don't share your information with anyone else unless the law requires it.</p>
          <p>Connections are encrypted. We store sign-in keys only in scrambled form.</p></section>

        <section className="card"><h2>How long we keep it, and deleting it</h2>
          <p>We keep your player and match history until you ask us to delete them. Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> from the address you sign in with, and we'll delete your account and its information. If you play as a guest, send us your nickname and when you last played.</p>
          <p>You can also remove {APP_NAME}'s access in your Google account settings.</p></section>

        <div className="foot"><Link to="/" className="text-link">Back to the game</Link></div>
      </main>
      <Nav />
    </>
  );
}
