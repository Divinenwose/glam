-- Admins can READ every conversation and message (to handle complaints, fraud and safety).
-- Read only: there is no admin insert, update or delete policy, so admins cannot send or change
-- anything in someone's chat. Customers and stylists still only see their own conversations.
DROP POLICY IF EXISTS "admin_read_conversations" ON conversations;
CREATE POLICY "admin_read_conversations" ON conversations FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "admin_read_messages" ON messages;
CREATE POLICY "admin_read_messages" ON messages FOR SELECT TO authenticated USING (public.is_admin());
