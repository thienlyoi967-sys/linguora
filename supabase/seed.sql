insert into lessons values
(1,'A1',1,'Chào hỏi','Động từ to be: I am, you are, he/she is.','[["hello","xin chào"],["name","tên"],["friend","bạn bè"],["teacher","giáo viên"]]'),
(2,'A1',2,'Gia đình','Tính từ sở hữu: my, your, his, her.','[["mother","mẹ"],["father","bố"],["sister","chị/em gái"],["brother","anh/em trai"]]'),
(3,'A2',3,'Thói quen hằng ngày','Hiện tại đơn: he/she/it + động từ thêm s/es.','[["wake up","thức dậy"],["breakfast","bữa sáng"],["usually","thường"],["homework","bài tập về nhà"]]');
insert into questions (lesson_id, prompt, options, answer) values
(1,'I ___ a student.','["am","is","are"]',1),(1,'She ___ my friend.','["am","is","are"]',2),(1,'"Teacher" nghĩa là gì?','["giáo viên","bạn bè","tên"]',1),
(2,'He is Nam. ___ sister is Lan.','["Her","His","My"]',2),(2,'"Mother" nghĩa là gì?','["bố","chị gái","mẹ"]',3),(2,'I love ___ family.','["my","me","I"]',1),
(3,'He ___ at 6 a.m.','["wake up","wakes up","waking up"]',2),(3,'They ___ breakfast at home.','["has","having","have"]',3),(3,'"Usually" nghĩa là gì?','["thường","không bao giờ","hôm qua"]',1);
update lessons set published = true where id in (1,2,3);
