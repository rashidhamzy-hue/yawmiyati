-- Undo of 20270206140000_feed_words.sql. The store's feeds go on without it: a list that cannot be read leaves each product as it was.
drop function public.public_feed_words(text);
drop table public.feed_pictures;
