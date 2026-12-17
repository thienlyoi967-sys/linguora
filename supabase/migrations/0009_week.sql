create policy own_days on study_days for select using (auth.uid() = user_id);
