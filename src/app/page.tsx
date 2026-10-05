import { redirect } from "next/navigation";
import { DEFAULT_REDIRECT } from "@/lib/auth/constants";

/** The proxy sends signed-out visitors on to /login. */
export default function Home() {
  redirect(DEFAULT_REDIRECT);
}
