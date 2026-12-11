-- ============================================================================
-- Amiel's Library — Seed Data for MySQL / MariaDB (XAMPP Ready)
-- Public seed account passwords are disabled.
-- ============================================================================

USE library_management_system;

INSERT INTO settings (setting_key, setting_value) VALUES
('library_name', 'Amiel''s Library'),
('library_address', 'Ortigas Extension, Cainta, Rizal, Philippines'),
('library_email', 'library@ortigas-cainta.sti.edu.ph'),
('library_phone', '+63 917 555 0100'),
('operating_hours', 'Mon-Sat 08:00-19:00 PHT'),
('timezone', 'Asia/Manila'),
('loan_duration_days', '14'),
('max_active_loans', '5'),
('max_renewals', '2'),
('reservation_limit', '3'),
('reservation_pickup_hours', '48'),
('fine_per_day', '15.00'),
('max_fine_per_loan', '500.00'),
('fine_grace_days', '1'),
('appointment_slot_minutes', '30'),
('appointment_slot_capacity', '2'),
('appointment_operating_days', '[1,2,3,4,5,6]'),
('appointment_purposes', '["Library Assistance","Research Assistance","Special Collections Access","Account & Fine Inquiry"]'),
('registration_auto_approve', 'true'),
('public_catalogue_enabled', 'true'),
('session_timeout_minutes', '240');

INSERT INTO categories (id, name, description, created_at) VALUES
(1, 'Fantasy & Adventure', 'Fantasy series and adventure fiction for young readers', UTC_TIMESTAMP()),
(2, 'Picture Books', 'Illustrated picture books and read-aloud stories', UTC_TIMESTAMP()),
(3, 'Early Readers & Illustrated', 'Early reading and illustrated stories', UTC_TIMESTAMP()),
(4, 'Middle Grade & Graphic Novels', 'Chapter books and illustrated fiction for middle grade readers', UTC_TIMESTAMP());

INSERT INTO users (id, role, email, password_hash, account_status, created_at, updated_at, last_login_at) VALUES
(1, 'admin', 'sample-user-01@example.invalid', '!PUBLIC_SEED_LOGIN_DISABLED!', 'active', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 HOUR)),
(2, 'admin', 'sample-user-02@example.invalid', '!PUBLIC_SEED_LOGIN_DISABLED!', 'active', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 75 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)),
(3, 'borrower', 'sample-user-03@example.invalid', '!PUBLIC_SEED_LOGIN_DISABLED!', 'active', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 45 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 3 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR)),
(4, 'borrower', 'sample-user-04@example.invalid', '!PUBLIC_SEED_LOGIN_DISABLED!', 'active', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 28 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY)),
(5, 'borrower', 'sample-user-05@example.invalid', '!PUBLIC_SEED_LOGIN_DISABLED!', 'active', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 14 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)),
(6, 'borrower', 'sample-user-06@example.invalid', '!PUBLIC_SEED_LOGIN_DISABLED!', 'active', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 6 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 6 DAY), NULL),
(7, 'borrower', 'sample-user-07@example.invalid', '!PUBLIC_SEED_LOGIN_DISABLED!', 'pending_approval', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY), NULL);
INSERT INTO librarian_profiles (id, user_id, staff_code, first_name, last_name, contact_number, department, created_at, updated_at) VALUES
(1, 1, 'STAFF-DEMO-001', 'Demo', 'Administrator 1', '00000000000', 'Library Administration', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 90 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)),
(2, 2, 'STAFF-DEMO-002', 'Demo', 'Administrator 2', '00000000000', 'Circulation & Reference', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 75 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY));
INSERT INTO members (id, user_id, member_code, student_number, first_name, middle_name, last_name, contact_number, course, year_level, created_at, updated_at) VALUES
(1, 3, 'MEM-DEMO-001', '02000000001', 'Demo', NULL, 'Student 1', '00000000000', 'BS Computer Science', '3rd Year', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 45 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 3 DAY)),
(2, 4, 'MEM-DEMO-002', '02000000002', 'Demo', NULL, 'Student 2', '00000000000', 'BS Architecture', '4th Year', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 28 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 DAY)),
(3, 5, 'MEM-DEMO-003', '02000000003', 'Demo', NULL, 'Student 3', '00000000000', 'BS Information Technology', '2nd Year', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 14 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)),
(4, 6, 'MEM-DEMO-004', '02000000004', 'Demo', NULL, 'Student 4', '00000000000', 'BS Accountancy', '2nd Year', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 6 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 6 DAY)),
(5, 7, 'MEM-DEMO-005', '02000000005', 'Demo', NULL, 'Student 5', '00000000000', 'BS Computer Engineering', '1st Year', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY));
INSERT INTO books
(id, isbn, title, subtitle, publisher, publication_year, edition, category_id, description, language, shelf_location, cover_image, cover_accent, record_status, created_at, updated_at)
VALUES
(1, '9781551927282', 'Harry Potter and the Philosopher''s Stone', 'Published in the U.S. as Harry Potter and the Sorcerer''s Stone', 'Raincoast Books', 2004, 'Hardcover', 1, 'An immersive boarding-school fantasy introducing Harry Potter to Hogwarts, magic, and lasting friendships.', 'English', 'Childrens Section - A A01', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(2, '0747538484', 'Harry Potter and the Chamber of Secrets', NULL, 'Bloomsbury', 1998, NULL, 1, NULL, 'English', 'Childrens Section - A A02', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(3, '9781408855676', 'Harry Potter and the Prisoner of Azkaban', NULL, 'Bloomsbury', 2014, 'Paperback', 1, NULL, 'English', 'Childrens Section - A A03', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(4, '9781526691262', 'Harry Potter and the Goblet of Fire', NULL, 'Bloomsbury Publishing Plc', 2025, NULL, 1, NULL, 'English', 'Childrens Section - A A04', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(5, '9780439358064', 'Harry Potter and the Order of the Phoenix', NULL, 'Arthur A. Levine Books', 2003, NULL, 1, NULL, 'English', 'Childrens Section - A A05', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(6, '9781408855706', 'Harry Potter and the Half-Blood Prince', NULL, 'Bloomsbury', 2014, NULL, 1, NULL, 'English', 'Childrens Section - A A06', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(7, '0545010225', 'Harry Potter and the Deathly Hallows', NULL, 'Arthur A. Levine Books', 2007, NULL, 1, NULL, 'English', 'Childrens Section - A A07', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(8, '9780007323128', 'The Lion, the Witch and the Wardrobe', NULL, 'HarperCollins Children''s Books', 1950, 'Paperback', 1, NULL, 'English', 'Childrens Section - A A08', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(9, '9780261667945', 'Prince Caspian', NULL, 'Harper Collins', 1951, 'Paperback', 1, NULL, 'English', 'Childrens Section - A A09', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(10, '9780545313940', 'The Voyage of the Dawn Treader', NULL, 'Scholastic', 1952, NULL, 1, NULL, 'English', 'Childrens Section - A A10', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(11, '9780007588572', 'The Silver Chair', NULL, 'HarperCollins Publishers Limited', 1953, 'Hardcover', 1, NULL, 'English', 'Childrens Section - A A11', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(12, '9780008663070', 'The Horse and His Boy', NULL, 'HarperCollins Publishers Limited', 1954, NULL, 1, NULL, 'English', 'Childrens Section - A A12', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(13, '0006792421', 'The Magician''s Nephew', NULL, 'Hammersmith', 1955, NULL, 1, NULL, 'English', 'Childrens Section - A A13', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(14, '9780064405034', 'The Last Battle', NULL, 'HarperTrophy', 1956, NULL, 1, NULL, 'English', 'Childrens Section - A A14', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(15, '9780399226908', 'The Very Hungry Caterpillar', NULL, 'World of Eric Carle', 2019, 'Board book', 2, 'A tactile counting classic with die-cut holes introducing days of the week, foods, and butterfly metamorphosis.', 'English', 'Childrens Section - A B01', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(16, '9780230748606', 'Goodnight Moon', NULL, 'Macmillan Publishers Limited', 2010, NULL, 2, 'A soothing bedtime ritual built on gentle rhymes and dimming room illustrations.', 'English', 'Childrens Section - A B02', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(17, '9780064430555', 'Where the Wild Things Are', NULL, 'HarperCollins Publishers', 1984, 'Paperback', 2, 'An imaginative adventure following Max as he sails to an island of monsters and returns home to supper.', 'English', 'Childrens Section - A B03', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(18, '9780670012701', 'The Snowy Day', NULL, 'Viking Children''s Books', 2011, '50th anniversary special edition', 2, 'A celebrated story capturing young Peter''s quiet, joyful exploration of a fresh snowfall in his city neighborhood.', 'English', 'Childrens Section - A B04', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(19, '9781481420358', 'Chicka Chicka Boom Boom', NULL, 'Simon and Schuster', 2009, NULL, 2, 'An energetic alphabet chant where lowercase letters race each other up a coconut tree.', 'English', 'Childrens Section - A B05', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(20, '9788936446819', 'Watermelon Pool', NULL, 'Chang-jag and Bipyeong Company', 2015, NULL, 2, 'A translated Korean picture book celebrating summer imagination as characters dive into a giant, refreshing watermelon.', 'Korean', 'Childrens Section - A B06', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(21, '9780394900162', 'Green Eggs and Ham', NULL, 'Random House Books for Young Readers', 2010, NULL, 3, 'A rhythmic 50-word vocabulary classic built on playful repetition that helps early readers build confidence.', 'English', 'Childrens Section - A C01', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(22, '9780008121884', 'Frog and Toad Together', NULL, 'HarperCollins Publishers Limited', 2015, NULL, 3, 'Five warm, humorous friendship stories with large text and illustrations that bridge picture books and independent reading.', 'English', 'Childrens Section - A C02', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(23, '9781518236921', 'Click, Clack, Moo', NULL, 'Simon Spotlight', 2016, NULL, 3, 'A barnyard comedy about typing cows who go on strike and leave typed demands for Farmer Brown.', 'English', 'Childrens Section - A C03', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(24, '0060245867', 'If You Give a Mouse a Cookie', NULL, 'Harper & Row', 1985, '1st edition', 3, 'A circular cause-and-effect tale following an energetic mouse whose simple request sets off a chaotic chain reaction.', 'English', 'Childrens Section - A C04', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(25, '0060256656', 'The Giving Tree', NULL, 'Harper & Row', 1977, NULL, 3, 'A minimalist fable exploring generosity and growing up through the lifelong bond between a boy and a tree.', 'English', 'Childrens Section - A C05', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(26, '0064400557', 'Charlotte''s Web', NULL, 'Harper and Brothers', 1952, NULL, 4, 'A farmyard classic about loyalty and friendship as a clever spider writes messages in her web to save Wilbur the pig.', 'English', 'Childrens Section - A D01', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(27, '9780140387674', 'Matilda', NULL, 'Penguin Books, Limited', 1997, NULL, 4, 'A witty story about a brilliant young bookworm who uses her intellect and telekinetic powers to stand up to cruel adults.', 'English', 'Childrens Section - A D02', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(28, '9780241672037', 'The Lightning Thief', NULL, 'Puffin', 2023, 'Paperback', 4, 'A fast-paced modern mythology quest following Percy Jackson as he discovers he is a demigod.', 'English', 'Childrens Section - A D03', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(29, '9781536435078', 'The Wild Robot', NULL, 'Little, Brown Books for Young Readers', 2020, NULL, 4, 'A nature-meets-technology tale with short chapters about a robot named Roz learning to survive on a wild island.', 'English', 'Childrens Section - A D04', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(30, '9781435234130', 'Holes', NULL, 'Farrar Straus & Giroux', 2008, NULL, 4, 'A layered mystery weaving together Stanley Yelnats''s desert camp punishment with a century-old family curse.', 'English', 'Childrens Section - A D05', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(31, '9780810993136', 'Diary of a Wimpy Kid', NULL, 'Amulet Books', 2007, 'Hardcover', 4, 'An illustrated diary packed with doodles and middle-school misadventures that appeals especially to reluctant readers.', 'English', 'Childrens Section - A D06', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(32, '9781408818619', 'Coraline', NULL, 'Bloomsbury Publishing PLC', 2001, NULL, 4, 'A spooky, atmospheric fantasy in which a curious girl unlocks a bricked-up door to find an eerie parallel world.', 'English', 'Childrens Section - A D07', NULL, '#563826', 'active', UTC_TIMESTAMP(), UTC_TIMESTAMP());

INSERT INTO book_authors (book_id, author_name, author_order) VALUES
(1, 'J.K. Rowling', 1),
(2, 'J.K. Rowling', 1),
(3, 'J.K. Rowling', 1),
(4, 'J.K. Rowling', 1),
(5, 'J.K. Rowling', 1),
(6, 'J.K. Rowling', 1),
(7, 'J.K. Rowling', 1),
(8, 'C.S. Lewis', 1),
(9, 'C.S. Lewis', 1),
(10, 'C.S. Lewis', 1),
(11, 'C.S. Lewis', 1),
(12, 'C.S. Lewis', 1),
(13, 'C.S. Lewis', 1),
(14, 'C.S. Lewis', 1),
(15, 'Eric Carle', 1),
(16, 'Margaret Wise Brown', 1),
(17, 'Maurice Sendak', 1),
(18, 'Ezra Jack Keats', 1),
(19, 'Bill Martin Jr.', 1),
(19, 'John Archambault', 2),
(20, 'Annyeong Dal', 1),
(21, 'Dr. Seuss', 1),
(22, 'Arnold Lobel', 1),
(23, 'Doreen Cronin', 1),
(24, 'Laura Numeroff', 1),
(25, 'Shel Silverstein', 1),
(26, 'E.B. White', 1),
(27, 'Roald Dahl', 1),
(28, 'Rick Riordan', 1),
(29, 'Peter Brown', 1),
(30, 'Louis Sachar', 1),
(31, 'Jeff Kinney', 1),
(32, 'Neil Gaiman', 1);

INSERT INTO book_copies
(id, book_id, accession_number, shelf_location, copy_status, condition_status, notes, created_at, updated_at)
VALUES
(1, 1, 'ACC-CAT-0001', 'Childrens Section - A A01', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(2, 2, 'ACC-CAT-0002', 'Childrens Section - A A02', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(3, 3, 'ACC-CAT-0003', 'Childrens Section - A A03', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(4, 4, 'ACC-CAT-0004', 'Childrens Section - A A04', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(5, 5, 'ACC-CAT-0005', 'Childrens Section - A A05', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(6, 6, 'ACC-CAT-0006', 'Childrens Section - A A06', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(7, 7, 'ACC-CAT-0007', 'Childrens Section - A A07', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(8, 8, 'ACC-CAT-0008', 'Childrens Section - A A08', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(9, 9, 'ACC-CAT-0009', 'Childrens Section - A A09', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(10, 10, 'ACC-CAT-0010', 'Childrens Section - A A10', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(11, 11, 'ACC-CAT-0011', 'Childrens Section - A A11', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(12, 12, 'ACC-CAT-0012', 'Childrens Section - A A12', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(13, 13, 'ACC-CAT-0013', 'Childrens Section - A A13', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(14, 14, 'ACC-CAT-0014', 'Childrens Section - A A14', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(15, 15, 'ACC-CAT-0015', 'Childrens Section - A B01', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(16, 16, 'ACC-CAT-0016', 'Childrens Section - A B02', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(17, 17, 'ACC-CAT-0017', 'Childrens Section - A B03', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(18, 18, 'ACC-CAT-0018', 'Childrens Section - A B04', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(19, 19, 'ACC-CAT-0019', 'Childrens Section - A B05', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(20, 20, 'ACC-CAT-0020', 'Childrens Section - A B06', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(21, 21, 'ACC-CAT-0021', 'Childrens Section - A C01', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(22, 22, 'ACC-CAT-0022', 'Childrens Section - A C02', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(23, 23, 'ACC-CAT-0023', 'Childrens Section - A C03', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(24, 24, 'ACC-CAT-0024', 'Childrens Section - A C04', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(25, 25, 'ACC-CAT-0025', 'Childrens Section - A C05', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(26, 26, 'ACC-CAT-0026', 'Childrens Section - A D01', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(27, 27, 'ACC-CAT-0027', 'Childrens Section - A D02', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(28, 28, 'ACC-CAT-0028', 'Childrens Section - A D03', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(29, 29, 'ACC-CAT-0029', 'Childrens Section - A D04', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(30, 30, 'ACC-CAT-0030', 'Childrens Section - A D05', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(31, 31, 'ACC-CAT-0031', 'Childrens Section - A D06', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP()),
(32, 32, 'ACC-CAT-0032', 'Childrens Section - A D07', 'available', 'good', NULL, UTC_TIMESTAMP(), UTC_TIMESTAMP());



INSERT INTO appointments (id, member_id, purpose, appointment_start, appointment_end, status, student_note, reviewed_by, staff_note, created_at, updated_at) VALUES
(1, 1, 'Research Assistance', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 2 DAY), DATE_ADD(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 2 DAY), INTERVAL 30 MINUTE), 'approved', 'Looking for archival monographs on graph theory and information visualization.', 2, 'Meet at Reference Desk 2 with the librarian.', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY)),
(2, 2, 'Special Collections Access', DATE_ADD(UTC_TIMESTAMP(), INTERVAL 3 DAY), DATE_ADD(DATE_ADD(UTC_TIMESTAMP(), INTERVAL 3 DAY), INTERVAL 30 MINUTE), 'pending', 'Requesting supervised viewing of early 20th-century architectural folios.', NULL, NULL, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 HOUR), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 HOUR));

INSERT INTO notifications (id, user_id, title, message, type, related_record_type, related_record_id, is_read, created_at) VALUES
(2, 3, 'Appointment Approved', 'Your Research Assistance appointment has been confirmed by the librarian.', 'appointment_update', 'appointment', 1, 0, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 DAY));

INSERT INTO announcements (id, title, content, audience, published_by, published_at, status) VALUES
(1, 'Extended Finals Week Reading Room Hours', 'Main Reading Hall remains open until 19:00 PHT Monday through Saturday during examination periods.', 'all', 1, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 5 DAY), 'published'),
(2, 'Children''s Collection Now Available', 'A new selection of fantasy series, picture books, early readers, and middle grade titles is available for circulation.', 'borrowers', 2, DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 DAY), 'published');

INSERT INTO support_tickets (id, user_id, subject, message, status, assigned_to, staff_reply, created_at, updated_at) VALUES
(1, 3, 'Question about inter-semester loan renewal', 'Can active 14-day loans be renewed once during break if no reservation queue exists?', 'resolved', 2, 'Yes! Active loans with zero active reservations can be renewed up to 2 times directly from your My Borrowings page.', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 7 DAY), DATE_SUB(UTC_TIMESTAMP(), INTERVAL 6 DAY));

INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, ip_address, created_at) VALUES
(1, 1, 'SYSTEM_INITIALIZED', 'system', NULL, 'Initialized Amiel''s Library records in MySQL.', '127.0.0.1', DATE_SUB(UTC_TIMESTAMP(), INTERVAL 3 HOUR));
