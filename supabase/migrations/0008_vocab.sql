create table vocab_details (word text primary key, ipa text, example text, synonyms text, antonyms text);
create table favorites (user_id uuid default auth.uid() references auth.users on delete cascade, word text check (length(word) <= 60), primary key (user_id, word));
alter table vocab_details enable row level security;
alter table favorites enable row level security;
create policy read_vocab on vocab_details for select to authenticated using (true);
create policy own_fav on favorites for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
insert into vocab_details values
('hello','/həˈləʊ/','Hello, how are you?','hi','goodbye'),
('friend','/frend/','Lan is my best friend.','pal, buddy','enemy'),
('teacher','/ˈtiːtʃə(r)/','Our teacher is kind.','instructor','student'),
('mother','/ˈmʌðə(r)/','My mother cooks well.','mom','father'),
('father','/ˈfɑːðə(r)/','His father is a doctor.','dad','mother'),
('breakfast','/ˈbrekfəst/','I have breakfast at 7.','morning meal',null),
('usually','/ˈjuːʒuəli/','I usually walk to school.','normally','rarely'),
('homework','/ˈhəʊmwɜːk/','I do my homework at night.','assignment',null);
