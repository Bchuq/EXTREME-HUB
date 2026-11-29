"use client";
import { createClient } from "@/lib/supabase-browser";
import { LogIn, LogOut } from "lucide-react";
import { useState } from "react";

export function LoginButton({ signedIn }: { signedIn: boolean }) {
  const [busy, setBusy] = useState(false);
  async function handleClick() {
    setBusy(true);
    try {
      const supabase = createClient();
      if (signedIn) {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
        window.location.reload();
        return;
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "discord",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) {
        const message = error.message.toLowerCase();
        if (message.includes("unsupported provider") || message.includes("provider is not enabled")) {
          window.alert("Discord 로그인이 아직 활성화되지 않았습니다.\n\nSupabase 대시보드 → Authentication → Providers → Discord에서 Discord 제공자를 켜고 Client ID와 Client Secret을 입력해 주세요.\n\n그다음 Supabase의 Callback URL을 Discord Developer Portal의 OAuth2 Redirects에 등록해야 합니다.");
        } else {
          window.alert(`로그인에 실패했습니다: ${error.message}`);
        }
      }
    } catch (error) {
      window.alert(error instanceof Error ? `인증 오류: ${error.message}` : "인증 중 알 수 없는 오류가 발생했습니다.");
    } finally { setBusy(false); }
  }
  return <button className="button button-primary login-button" onClick={handleClick} disabled={busy}>
    {signedIn ? <LogOut size={16} /> : <LogIn size={16} />}{busy ? "잠시만 기다려 주세요..." : signedIn ? "로그아웃" : "Discord로 로그인"}
  </button>;
}
