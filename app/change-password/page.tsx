import {requireStudyUser} from "../../lib/auth";
import PasswordForm from "./password-form";
export const dynamic="force-dynamic";
export default async function Page(){await requireStudyUser();return <PasswordForm/>;}
