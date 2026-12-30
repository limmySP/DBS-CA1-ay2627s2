-- Add the deletion marker when installing these functions on an existing database.
ALTER TABLE public.review_comment ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP WITH TIME ZONE;

CREATE OR REPLACE FUNCTION public.create_review(
    p_member_id INTEGER,
    p_product_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
)
RETURNS public.review
AS '
DECLARE
    created_review public.review;
BEGIN
    IF p_product_id IS NULL OR p_product_id <= 0 THEN
        RAISE EXCEPTION USING ERRCODE = ''RV400'', MESSAGE = ''A valid product ID is required.'';
    END IF;

    IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION USING ERRCODE = ''RV400'', MESSAGE = ''Rating must be from 1 to 5.'';
    END IF;

    IF p_review_text IS NULL OR p_review_text !~ ''[^[:space:]]'' THEN
        RAISE EXCEPTION USING ERRCODE = ''RV400'', MESSAGE = ''Review text is required.'';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.product WHERE id = p_product_id) THEN
        RAISE EXCEPTION USING ERRCODE = ''RV404'', MESSAGE = ''Product not found.'';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.sale_order AS so
        JOIN public.sale_order_item AS soi ON soi.sale_order_id = so.id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = ''COMPLETED''
    ) THEN
        RAISE EXCEPTION USING ERRCODE = ''RV403'', MESSAGE = ''You can only review products from your completed orders.'';
    END IF;

    INSERT INTO public.review (member_id, product_id, rating, review_text)
    VALUES (p_member_id, p_product_id, p_rating, p_review_text)
    ON CONFLICT ON CONSTRAINT uq_review_member_product DO NOTHING
    RETURNING * INTO created_review;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = ''RV409'', MESSAGE = ''You already reviewed this product.'';
    END IF;

    RETURN created_review;
END;
' LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.get_reviews(p_member_id INTEGER)
RETURNS TABLE (
    id INTEGER,
    member_id INTEGER,
    product_id INTEGER,
    product_name CHARACTER VARYING,
    rating SMALLINT,
    review_text TEXT,
    created_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE
)
STABLE
BEGIN ATOMIC
    SELECT r.id, r.member_id, r.product_id, p.name, r.rating, r.review_text, r.created_at, r.updated_at
    FROM public.review AS r
    JOIN public.product AS p ON p.id = r.product_id
    WHERE r.member_id = p_member_id
    ORDER BY r.updated_at DESC, r.id DESC;
END;

CREATE OR REPLACE FUNCTION public.update_review(
    p_member_id INTEGER,
    p_review_id INTEGER,
    p_rating INTEGER,
    p_review_text TEXT
)
RETURNS public.review
AS '
DECLARE
    updated_review public.review;
BEGIN
    IF p_review_id IS NULL OR p_review_id <= 0 THEN
        RAISE EXCEPTION USING ERRCODE = ''RV400'', MESSAGE = ''A valid review ID is required.'';
    END IF;

    IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION USING ERRCODE = ''RV400'', MESSAGE = ''Rating must be from 1 to 5.'';
    END IF;

    IF p_review_text IS NULL OR p_review_text !~ ''[^[:space:]]'' THEN
        RAISE EXCEPTION USING ERRCODE = ''RV400'', MESSAGE = ''Review text is required.'';
    END IF;

    UPDATE public.review
    SET rating = p_rating, review_text = p_review_text, updated_at = CURRENT_TIMESTAMP
    WHERE id = p_review_id AND member_id = p_member_id
    RETURNING * INTO updated_review;

    IF FOUND THEN
        RETURN updated_review;
    END IF;

    IF EXISTS (SELECT 1 FROM public.review WHERE id = p_review_id) THEN
        RAISE EXCEPTION USING ERRCODE = ''RV403'', MESSAGE = ''You can only update your own reviews.'';
    END IF;

    RAISE EXCEPTION USING ERRCODE = ''RV404'', MESSAGE = ''Review not found.'';
END;
' LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.get_comments(p_review_id INTEGER)
RETURNS TABLE (
    id INTEGER,
    parent_comment_id INTEGER,
    member_username CHARACTER VARYING,
    comment_text TEXT,
    created_at TIMESTAMP WITH TIME ZONE
)
STABLE
BEGIN ATOMIC
    SELECT c.id, c.parent_comment_id,
           CASE WHEN c.deleted_at IS NULL THEN m.username END,
           c.comment_text, c.created_at
    FROM public.review_comment AS c
    JOIN public.member AS m ON m.id = c.member_id
    WHERE c.review_id = p_review_id
    ORDER BY c.created_at, c.id;
END;

CREATE OR REPLACE FUNCTION public.delete_review(p_member_id INTEGER, p_review_id INTEGER)
RETURNS INTEGER
AS '
BEGIN
    IF p_review_id IS NULL OR p_review_id <= 0 THEN
        RAISE EXCEPTION USING ERRCODE = ''RV400'', MESSAGE = ''A valid review ID is required.'';
    END IF;

    DELETE FROM public.review
    WHERE id = p_review_id AND member_id = p_member_id;

    IF FOUND THEN
        RETURN p_review_id;
    END IF;

    IF EXISTS (SELECT 1 FROM public.review WHERE id = p_review_id) THEN
        RAISE EXCEPTION USING ERRCODE = ''RV403'', MESSAGE = ''You can only delete your own reviews.'';
    END IF;

    RAISE EXCEPTION USING ERRCODE = ''RV404'', MESSAGE = ''Review not found.'';
END;
' LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.create_comment(
    p_member_id INTEGER,
    p_review_id INTEGER,
    p_comment_text TEXT,
    p_parent_comment_id INTEGER DEFAULT NULL
)
RETURNS INTEGER
AS '
DECLARE
    review_author INTEGER;
    parent_author INTEGER;
    new_comment_id INTEGER;
BEGIN
    IF p_review_id IS NULL OR p_review_id <= 0 THEN
        RAISE EXCEPTION USING ERRCODE = ''RV400'', MESSAGE = ''A valid review ID is required.'';
    END IF;

    IF p_comment_text IS NULL OR p_comment_text !~ ''[^[:space:]]'' THEN
        RAISE EXCEPTION USING ERRCODE = ''RV400'', MESSAGE = ''Enter a comment first.'';
    END IF;

    SELECT member_id INTO review_author
    FROM public.review WHERE id = p_review_id
    FOR KEY SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = ''RV404'', MESSAGE = ''Review not found.'';
    END IF;

    IF p_parent_comment_id IS NULL THEN
        IF p_member_id = review_author THEN
            RAISE EXCEPTION USING ERRCODE = ''RV403'', MESSAGE = ''You can only reply to other members on your own review.'';
        END IF;
    ELSE
        SELECT member_id INTO parent_author
        FROM public.review_comment
        WHERE id = p_parent_comment_id AND review_id = p_review_id AND deleted_at IS NULL
        FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION USING ERRCODE = ''RV404'', MESSAGE = ''The comment you are replying to is unavailable.'';
        END IF;
        IF p_member_id = review_author AND p_member_id = parent_author THEN
            RAISE EXCEPTION USING ERRCODE = ''RV403'', MESSAGE = ''You can only reply to other members on your own review.'';
        END IF;
    END IF;

    INSERT INTO public.review_comment (review_id, member_id, parent_comment_id, comment_text)
    VALUES (p_review_id, p_member_id, p_parent_comment_id, p_comment_text)
    RETURNING id INTO new_comment_id;

    RETURN new_comment_id;
END;
' LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION public.delete_comment(p_member_id INTEGER, p_comment_id INTEGER)
RETURNS INTEGER
AS '
BEGIN
    IF p_comment_id IS NULL OR p_comment_id <= 0 THEN
        RAISE EXCEPTION USING ERRCODE = ''RV400'', MESSAGE = ''A valid comment ID is required.'';
    END IF;

    -- Keep a placeholder so replies from other members stay in the thread.
    UPDATE public.review_comment
    SET comment_text = ''Comment deleted.'', deleted_at = CURRENT_TIMESTAMP
    WHERE id = p_comment_id AND member_id = p_member_id AND deleted_at IS NULL;

    IF FOUND THEN
        RETURN p_comment_id;
    END IF;

    IF EXISTS (SELECT 1 FROM public.review_comment WHERE id = p_comment_id AND deleted_at IS NULL) THEN
        RAISE EXCEPTION USING ERRCODE = ''RV403'', MESSAGE = ''You can only delete your own comments.'';
    END IF;

    RAISE EXCEPTION USING ERRCODE = ''RV404'', MESSAGE = ''Comment not found.'';
END;
' LANGUAGE plpgsql;
