import { createClient } from "@/lib/supabase-browser";

type SendNotificationParams = {
  recipientId: string;
  senderId?: string | null;
  type: string;
  title: string;
  message: string;
  payload?: Record<string, unknown>;
};

export async function sendNotification({
  recipientId,
  senderId = null,
  type,
  title,
  message,
  payload = {},
}: SendNotificationParams) {
  if (!recipientId) {
    return { success: false, error: "알림 수신자가 없습니다." };
  }

  const supabase = createClient();

  const { error } = await supabase
    .from("eh_notifications")
    .insert({
      recipient_id: recipientId,
      sender_id: senderId,
      type,
      title,
      message,
      payload,
    });

  if (error) {
    console.error("알림 생성 실패:", error);
    return { success: false, error: error.message };
  }

  return { success: true, error: null };
}