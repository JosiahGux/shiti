import { redirect } from "next/navigation";
import { getStudyUser } from "../../lib/auth";
import LoginForm from "./login-form";
export const dynamic="force-dynamic";
export default async function LoginPage(){if(await getStudyUser())redirect("/");return <LoginForm/>;}
