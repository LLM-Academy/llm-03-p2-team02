import { CustomerPage } from "@/components/CustomerPage";

export const metadata = { title: "Privacy notice" };

export default function Privacy() {
  return (
    <CustomerPage>
      <h1>Privacy notice</h1>
      <p className="notice">Draft for a student pilot. It has not been reviewed by a lawyer.</p>
      <h2>What we collect</h2>
      <p>The buyer’s email address and messages, and the measurements that the buyer or the wearer enters. To stop spam, we keep a scrambled code made from your IP address for about a day.</p>
      <h2>Why</h2>
      <p>To pass the question to the shop, ask for missing measurements, and prepare one order sheet that the buyer and the shop both check. We do not use measurements for anything else.</p>
      <h2>Who sees it</h2>
      <p>The shop you choose, our project team, and anyone who has the buyer’s link. The wearer’s link shows the measurements but not the email, the price or the messages, except the help written for the wearer. Our database and hosting providers store it for us. We send messages, including notes from the wearer, to Anthropic, an AI company in the United States, to translate them and fill in the order sheet. The numbers typed into the measuring page are not sent to the AI. Anthropic may keep it for up to 30 days.</p>
      <h2>How long we keep it</h2>
      <p>We delete the messages, the measurements and the order sheet automatically 14 days after the pickup date, or 14 days after the last change if there is no date. We never keep them longer than 400 days after the first message. The links stop working at the same time.</p>
      <h2>Please do not send</h2>
      <p>Passwords, bank or card numbers, photos of faces, or the measurements of a child you do not care for.</p>
      <h2>Delete it sooner</h2>
      <p>Tell the shop, or reply to the email we sent you. The buyer or the wearer can ask. The shop can delete the messages, the measurements and the order sheet right away.</p>
    </CustomerPage>
  );
}
