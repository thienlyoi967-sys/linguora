insert into lessons (id, level, position, title, grammar, words, published) values
(101,'B1',101,'Trải nghiệm','Hiện tại hoàn thành: have/has + V3.','[["journey","chuyến đi"],["abroad","ở nước ngoài"],["memorable","đáng nhớ"]]',true),
(102,'B2',102,'Môi trường','Câu điều kiện loại 3: If + had V3, would have V3.','[["pollution","ô nhiễm"],["sustainable","bền vững"],["emission","khí thải"]]',true),
(103,'C1',103,'Công việc','Đảo ngữ: Not only did she..., but...','[["deadline","hạn chót"],["negotiate","đàm phán"],["meticulous","tỉ mỉ"]]',true),
(104,'C2',104,'Lập luận','Câu chẻ: What matters is...','[["nuance","sắc thái"],["compelling","thuyết phục"],["ubiquitous","phổ biến khắp nơi"]]',true)
on conflict do nothing;
insert into questions (lesson_id, prompt, options, answer)
select * from (values
(101,'I ___ never been abroad.','["has","have","am"]'::jsonb,2),(101,'"Journey" nghĩa là gì?','["chuyến đi","nhật ký","công việc"]',1),
(102,'If we had acted, we ___ it.','["will save","save","would have saved"]',3),(102,'"Sustainable" nghĩa là gì?','["ô nhiễm","bền vững","đắt đỏ"]',2),
(103,'Not only ___ late, but he forgot the file.','["was he","he was","he is"]',1),(103,'"Meticulous" nghĩa là gì?','["vội vàng","lười biếng","tỉ mỉ"]',3),
(104,'What matters ___ honesty.','["are","is","be"]',2),(104,'"Compelling" nghĩa là gì?','["thuyết phục","mơ hồ","nhàm chán"]',1)) v(l,p,o,a)
where not exists (select 1 from questions q where q.lesson_id = v.l);
