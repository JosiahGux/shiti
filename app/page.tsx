import { requireChatGPTUser } from "./chatgpt-auth";
import StudyApp from "./study-app";
export const dynamic = "force-dynamic";
export default async function Home() { const user = await requireChatGPTUser("/"); return <StudyApp userId={user.userId} />; }
