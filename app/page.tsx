import { requireStudyUser } from "../lib/auth";
import StudyApp from "./study-app";
export const dynamic="force-dynamic";
export default async function Home(){const user=await requireStudyUser();return <StudyApp userId={user.userId} />;}
