--
-- PostgreSQL database dump
--

\restrict pdgXPNeHoMJqhPbbtBPxeeXAyd4qH6YRTOTpEwPpUaVbX15vj0TFS3KPpJ5RQrE

-- Dumped from database version 18.3
-- Dumped by pg_dump version 18.3

-- Started on 2027-01-02 14:12:06

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 249 (class 1255 OID 120684)
-- Name: create_comment(integer, integer, text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_comment(p_member_id integer, p_review_id integer, p_comment_text text, p_parent_comment_id integer DEFAULT NULL::integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    review_author INTEGER;
    parent_author INTEGER;
    new_comment_id INTEGER;
BEGIN
    IF p_review_id IS NULL OR p_review_id <= 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'A valid review ID is required.';
    END IF;

    IF p_comment_text IS NULL OR p_comment_text !~ '[^[:space:]]' THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'Enter a comment first.';
    END IF;

    SELECT member_id INTO review_author
    FROM public.review WHERE id = p_review_id
    FOR KEY SHARE;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'RV404', MESSAGE = 'Review not found.';
    END IF;

    IF p_parent_comment_id IS NULL THEN
        IF p_member_id = review_author THEN
            RAISE EXCEPTION USING ERRCODE = 'RV403', MESSAGE = 'You can only reply to other members on your own review.';
        END IF;
    ELSE
        SELECT member_id INTO parent_author
        FROM public.review_comment
        WHERE id = p_parent_comment_id AND review_id = p_review_id AND deleted_at IS NULL
        FOR SHARE;

        IF NOT FOUND THEN
            RAISE EXCEPTION USING ERRCODE = 'RV404', MESSAGE = 'The comment you are replying to is unavailable.';
        END IF;
        IF p_member_id = review_author AND p_member_id = parent_author THEN
            RAISE EXCEPTION USING ERRCODE = 'RV403', MESSAGE = 'You can only reply to other members on your own review.';
        END IF;
    END IF;

    INSERT INTO public.review_comment (review_id, member_id, parent_comment_id, comment_text)
    VALUES (p_review_id, p_member_id, p_parent_comment_id, p_comment_text)
    RETURNING id INTO new_comment_id;

    RETURN new_comment_id;
END;
$$;


--
-- TOC entry 230 (class 1259 OID 119007)
-- Name: review; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.review (
    id integer NOT NULL,
    member_id integer NOT NULL,
    product_id integer NOT NULL,
    rating smallint NOT NULL,
    review_text text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT ck_review_rating CHECK (((rating >= 1) AND (rating <= 5))),
    CONSTRAINT ck_review_text CHECK ((review_text ~ '[^[:space:]]'::text))
);


--
-- TOC entry 246 (class 1255 OID 119039)
-- Name: create_review(integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_review(p_member_id integer, p_product_id integer, p_rating integer, p_review_text text) RETURNS public.review
    LANGUAGE plpgsql
    AS $$
DECLARE
    created_review public.review;
BEGIN
    IF p_product_id IS NULL OR p_product_id <= 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'A valid product ID is required.';
    END IF;

    IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'Rating must be from 1 to 5.';
    END IF;

    IF p_review_text IS NULL OR p_review_text !~ '[^[:space:]]' THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'Review text is required.';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.product WHERE id = p_product_id) THEN
        RAISE EXCEPTION USING ERRCODE = 'RV404', MESSAGE = 'Product not found.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM public.sale_order AS so
        JOIN public.sale_order_item AS soi ON soi.sale_order_id = so.id
        WHERE so.member_id = p_member_id
          AND soi.product_id = p_product_id
          AND so.status = 'COMPLETED'
    ) THEN
        RAISE EXCEPTION USING ERRCODE = 'RV403', MESSAGE = 'You can only review products from your completed orders.';
    END IF;

    INSERT INTO public.review (member_id, product_id, rating, review_text)
    VALUES (p_member_id, p_product_id, p_rating, p_review_text)
    ON CONFLICT ON CONSTRAINT uq_review_member_product DO NOTHING
    RETURNING * INTO created_review;

    IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'RV409', MESSAGE = 'You already reviewed this product.';
    END IF;

    RETURN created_review;
END;
$$;


--
-- TOC entry 250 (class 1255 OID 120685)
-- Name: delete_comment(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_comment(p_member_id integer, p_comment_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF p_comment_id IS NULL OR p_comment_id <= 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'A valid comment ID is required.';
    END IF;

    -- Keep a placeholder so replies from other members stay in the thread.
    UPDATE public.review_comment
    SET comment_text = 'Comment deleted.', deleted_at = CURRENT_TIMESTAMP
    WHERE id = p_comment_id AND member_id = p_member_id AND deleted_at IS NULL;

    IF FOUND THEN
        RETURN p_comment_id;
    END IF;

    IF EXISTS (SELECT 1 FROM public.review_comment WHERE id = p_comment_id AND deleted_at IS NULL) THEN
        RAISE EXCEPTION USING ERRCODE = 'RV403', MESSAGE = 'You can only delete your own comments.';
    END IF;

    RAISE EXCEPTION USING ERRCODE = 'RV404', MESSAGE = 'Comment not found.';
END;
$$;


--
-- TOC entry 245 (class 1255 OID 119042)
-- Name: delete_review(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_review(p_member_id integer, p_review_id integer) RETURNS integer
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF p_review_id IS NULL OR p_review_id <= 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'A valid review ID is required.';
    END IF;

    DELETE FROM public.review
    WHERE id = p_review_id AND member_id = p_member_id;

    IF FOUND THEN
        RETURN p_review_id;
    END IF;

    IF EXISTS (SELECT 1 FROM public.review WHERE id = p_review_id) THEN
        RAISE EXCEPTION USING ERRCODE = 'RV403', MESSAGE = 'You can only delete your own reviews.';
    END IF;

    RAISE EXCEPTION USING ERRCODE = 'RV404', MESSAGE = 'Review not found.';
END;
$$;


--
-- TOC entry 222 (class 1259 OID 118933)
-- Name: member; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member (
    id integer NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(50) NOT NULL,
    dob date NOT NULL,
    password character varying(255) NOT NULL,
    role integer NOT NULL,
    gender character(1) NOT NULL
);


--
-- TOC entry 232 (class 1259 OID 119718)
-- Name: review_comment; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.review_comment (
    id integer NOT NULL,
    review_id integer NOT NULL,
    member_id integer NOT NULL,
    parent_comment_id integer,
    comment_text text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    deleted_at timestamp with time zone,
    CONSTRAINT ck_comment_parent CHECK ((parent_comment_id <> id)),
    CONSTRAINT ck_comment_text CHECK ((comment_text ~ '[^[:space:]]'::text))
);


--
-- TOC entry 248 (class 1255 OID 119752)
-- Name: get_comments(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_comments(p_review_id integer) RETURNS TABLE(id integer, parent_comment_id integer, member_username character varying, comment_text text, created_at timestamp with time zone)
    LANGUAGE sql STABLE
    BEGIN ATOMIC
 SELECT c.id,
     c.parent_comment_id,
         CASE
             WHEN (c.deleted_at IS NULL) THEN m.username
             ELSE NULL::character varying
         END AS "case",
     c.comment_text,
     c.created_at
    FROM (public.review_comment c
      JOIN public.member m ON ((m.id = c.member_id)))
   WHERE (c.review_id = get_comments.p_review_id)
   ORDER BY c.created_at, c.id;
END;


--
-- TOC entry 224 (class 1259 OID 118956)
-- Name: product; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product (
    id integer NOT NULL,
    name character varying(255),
    description text,
    unit_price numeric NOT NULL,
    stock_quantity numeric DEFAULT 0 NOT NULL,
    country character varying(100),
    product_type character varying(50),
    image_url character varying(255) DEFAULT '/images/product.png'::character varying,
    manufactured_on timestamp without time zone
);


--
-- TOC entry 226 (class 1259 OID 118970)
-- Name: sale_order; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order (
    id integer NOT NULL,
    member_id integer,
    order_datetime timestamp without time zone NOT NULL,
    status character varying(10)
);


--
-- TOC entry 228 (class 1259 OID 118984)
-- Name: sale_order_item; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sale_order_item (
    id integer NOT NULL,
    sale_order_id integer NOT NULL,
    product_id integer NOT NULL,
    quantity numeric NOT NULL
);


--
-- TOC entry 251 (class 1255 OID 120686)
-- Name: get_reviewable_products(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_reviewable_products(p_member_id integer) RETURNS TABLE(id integer, name character varying)
    LANGUAGE sql STABLE
    BEGIN ATOMIC
 SELECT p.id,
     p.name
    FROM public.product p
   WHERE ((EXISTS ( SELECT 1
            FROM (public.sale_order so
              JOIN public.sale_order_item item ON ((item.sale_order_id = so.id)))
           WHERE ((so.member_id = get_reviewable_products.p_member_id) AND ((so.status)::text = 'COMPLETED'::text) AND (item.product_id = p.id)))) AND (NOT (EXISTS ( SELECT 1
            FROM public.review r
           WHERE ((r.member_id = get_reviewable_products.p_member_id) AND (r.product_id = p.id))))))
   ORDER BY p.name, p.id;
END;


--
-- TOC entry 244 (class 1255 OID 119040)
-- Name: get_reviews(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_reviews(p_member_id integer) RETURNS TABLE(id integer, member_id integer, product_id integer, product_name character varying, rating smallint, review_text text, created_at timestamp with time zone, updated_at timestamp with time zone)
    LANGUAGE sql STABLE
    BEGIN ATOMIC
 SELECT r.id,
     r.member_id,
     r.product_id,
     p.name,
     r.rating,
     r.review_text,
     r.created_at,
     r.updated_at
    FROM (public.review r
      JOIN public.product p ON ((p.id = r.product_id)))
   WHERE (r.member_id = get_reviews.p_member_id)
   ORDER BY r.updated_at DESC, r.id DESC;
END;


--
-- TOC entry 252 (class 1255 OID 120688)
-- Name: get_sale_order_summary(date, date, text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_sale_order_summary(p_start_date date DEFAULT NULL::date, p_end_date date DEFAULT NULL::date, p_product_type text DEFAULT NULL::text, p_gender text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_sort_by text DEFAULT 'order_date'::text) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    AS $$
DECLARE
    report JSONB;
BEGIN
    IF p_start_date > p_end_date THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'Start date must be on or before the end date.';
    END IF;
    IF p_gender NOT IN ('M', 'F') OR p_status NOT IN ('COMPLETED', 'PACKING', 'CANCELLED') THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'Choose a valid gender and order status.';
    END IF;
    IF p_sort_by IS NULL OR p_sort_by NOT IN ('order_date', 'total_amount', 'customer_name', 'status') THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'Choose a valid sort option.';
    END IF;

    WITH sales AS (
        SELECT so.id AS order_id, so.order_datetime, so.status,
               m.id AS member_id, m.username AS customer_name, m.gender,
               p.id AS product_id, p.name AS product_name, p.product_type, p.unit_price,
               COALESCE(SUM(item.quantity), 0) AS quantity,
               COALESCE(SUM(item.quantity * p.unit_price), 0) AS total_amount
        FROM public.sale_order AS so
        JOIN public.member AS m ON m.id = so.member_id
        LEFT JOIN public.sale_order_item AS item ON item.sale_order_id = so.id
        LEFT JOIN public.product AS p ON p.id = item.product_id
        WHERE (p_start_date IS NULL OR so.order_datetime >= p_start_date)
          AND (p_end_date IS NULL OR so.order_datetime < p_end_date + 1)
          AND (p_product_type IS NULL OR p.product_type = p_product_type)
          AND (p_gender IS NULL OR m.gender = p_gender)
          AND (p_status IS NULL OR so.status = p_status)
        GROUP BY so.id, m.id, p.id
    ), totals AS (
        SELECT COUNT(DISTINCT order_id) AS total_orders,
               COUNT(DISTINCT member_id) AS total_customers,
               COALESCE(SUM(total_amount) FILTER (WHERE status = 'COMPLETED'), 0) AS total_revenue,
               COALESCE(
                   SUM(total_amount) FILTER (WHERE status = 'COMPLETED') /
                   NULLIF(COUNT(DISTINCT order_id) FILTER (WHERE status = 'COMPLETED'), 0), 0
               ) AS average_order_value
        FROM sales
    ), category_sales AS (
        SELECT COALESCE(product_type, 'Uncategorised') AS product_type,
               COUNT(DISTINCT order_id) AS order_count,
               SUM(quantity) AS units,
               COALESCE(SUM(total_amount) FILTER (WHERE status = 'COMPLETED'), 0) AS revenue
        FROM sales
        WHERE product_id IS NOT NULL
        GROUP BY COALESCE(product_type, 'Uncategorised')
    )
    SELECT jsonb_build_object(
        'rows', COALESCE((
            SELECT jsonb_agg(s ORDER BY
                CASE WHEN p_sort_by = 'total_amount' THEN s.total_amount END DESC,
                CASE WHEN p_sort_by = 'customer_name' THEN s.customer_name END,
                CASE WHEN p_sort_by = 'status' THEN s.status END,
                s.order_datetime DESC, s.order_id DESC, s.product_id)
            FROM sales AS s
        ), '[]'::jsonb),
        'summary', (SELECT to_jsonb(t) FROM totals AS t),
        'categories', COALESCE((
            SELECT jsonb_agg(c ORDER BY c.revenue DESC, c.product_type)
            FROM category_sales AS c
        ), '[]'::jsonb)
    ) INTO report;

    RETURN report;
END;
$$;


--
-- TOC entry 247 (class 1255 OID 119041)
-- Name: update_review(integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_review(p_member_id integer, p_review_id integer, p_rating integer, p_review_text text) RETURNS public.review
    LANGUAGE plpgsql
    AS $$
DECLARE
    updated_review public.review;
BEGIN
    IF p_review_id IS NULL OR p_review_id <= 0 THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'A valid review ID is required.';
    END IF;

    IF p_rating IS NULL OR p_rating NOT BETWEEN 1 AND 5 THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'Rating must be from 1 to 5.';
    END IF;

    IF p_review_text IS NULL OR p_review_text !~ '[^[:space:]]' THEN
        RAISE EXCEPTION USING ERRCODE = 'RV400', MESSAGE = 'Review text is required.';
    END IF;

    UPDATE public.review
    SET rating = p_rating, review_text = p_review_text, updated_at = CURRENT_TIMESTAMP
    WHERE id = p_review_id AND member_id = p_member_id
    RETURNING * INTO updated_review;

    IF FOUND THEN
        RETURN updated_review;
    END IF;

    IF EXISTS (SELECT 1 FROM public.review WHERE id = p_review_id) THEN
        RAISE EXCEPTION USING ERRCODE = 'RV403', MESSAGE = 'You can only update your own reviews.';
    END IF;

    RAISE EXCEPTION USING ERRCODE = 'RV404', MESSAGE = 'Review not found.';
END;
$$;


--
-- TOC entry 221 (class 1259 OID 118932)
-- Name: member_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.member_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5095 (class 0 OID 0)
-- Dependencies: 221
-- Name: member_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_id_seq OWNED BY public.member.id;


--
-- TOC entry 220 (class 1259 OID 118925)
-- Name: member_role; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.member_role (
    id integer NOT NULL,
    name character varying(25)
);


--
-- TOC entry 219 (class 1259 OID 118924)
-- Name: member_role_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.member_role_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5096 (class 0 OID 0)
-- Dependencies: 219
-- Name: member_role_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.member_role_id_seq OWNED BY public.member_role.id;


--
-- TOC entry 223 (class 1259 OID 118955)
-- Name: product_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.product_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5097 (class 0 OID 0)
-- Dependencies: 223
-- Name: product_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.product_id_seq OWNED BY public.product.id;


--
-- TOC entry 231 (class 1259 OID 119717)
-- Name: review_comment_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.review_comment_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5098 (class 0 OID 0)
-- Dependencies: 231
-- Name: review_comment_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.review_comment_id_seq OWNED BY public.review_comment.id;


--
-- TOC entry 229 (class 1259 OID 119006)
-- Name: review_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.review_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5099 (class 0 OID 0)
-- Dependencies: 229
-- Name: review_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.review_id_seq OWNED BY public.review.id;


--
-- TOC entry 225 (class 1259 OID 118969)
-- Name: sale_order_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sale_order_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5100 (class 0 OID 0)
-- Dependencies: 225
-- Name: sale_order_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_id_seq OWNED BY public.sale_order.id;


--
-- TOC entry 227 (class 1259 OID 118983)
-- Name: sale_order_item_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sale_order_item_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- TOC entry 5101 (class 0 OID 0)
-- Dependencies: 227
-- Name: sale_order_item_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sale_order_item_id_seq OWNED BY public.sale_order_item.id;


--
-- TOC entry 4896 (class 2604 OID 118936)
-- Name: member id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member ALTER COLUMN id SET DEFAULT nextval('public.member_id_seq'::regclass);


--
-- TOC entry 4895 (class 2604 OID 118928)
-- Name: member_role id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role ALTER COLUMN id SET DEFAULT nextval('public.member_role_id_seq'::regclass);


--
-- TOC entry 4897 (class 2604 OID 118959)
-- Name: product id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product ALTER COLUMN id SET DEFAULT nextval('public.product_id_seq'::regclass);


--
-- TOC entry 4902 (class 2604 OID 119010)
-- Name: review id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review ALTER COLUMN id SET DEFAULT nextval('public.review_id_seq'::regclass);


--
-- TOC entry 4905 (class 2604 OID 119721)
-- Name: review_comment id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review_comment ALTER COLUMN id SET DEFAULT nextval('public.review_comment_id_seq'::regclass);


--
-- TOC entry 4900 (class 2604 OID 118973)
-- Name: sale_order id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order ALTER COLUMN id SET DEFAULT nextval('public.sale_order_id_seq'::regclass);


--
-- TOC entry 4901 (class 2604 OID 118987)
-- Name: sale_order_item id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item ALTER COLUMN id SET DEFAULT nextval('public.sale_order_item_id_seq'::regclass);


--
-- TOC entry 4914 (class 2606 OID 118949)
-- Name: member member_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_email_key UNIQUE (email);


--
-- TOC entry 4916 (class 2606 OID 118945)
-- Name: member member_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_pkey PRIMARY KEY (id);


--
-- TOC entry 4912 (class 2606 OID 118931)
-- Name: member_role member_role_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member_role
    ADD CONSTRAINT member_role_pkey PRIMARY KEY (id);


--
-- TOC entry 4918 (class 2606 OID 118947)
-- Name: member member_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT member_username_key UNIQUE (username);


--
-- TOC entry 4920 (class 2606 OID 118968)
-- Name: product product_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product
    ADD CONSTRAINT product_pkey PRIMARY KEY (id);


--
-- TOC entry 4931 (class 2606 OID 119733)
-- Name: review_comment review_comment_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review_comment
    ADD CONSTRAINT review_comment_pkey PRIMARY KEY (id);


--
-- TOC entry 4927 (class 2606 OID 119025)
-- Name: review review_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT review_pkey PRIMARY KEY (id);


--
-- TOC entry 4924 (class 2606 OID 118995)
-- Name: sale_order_item sale_order_item_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT sale_order_item_pkey PRIMARY KEY (id);


--
-- TOC entry 4922 (class 2606 OID 118977)
-- Name: sale_order sale_order_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT sale_order_pkey PRIMARY KEY (id);


--
-- TOC entry 4933 (class 2606 OID 119735)
-- Name: review_comment uq_comment_review_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review_comment
    ADD CONSTRAINT uq_comment_review_id UNIQUE (review_id, id);


--
-- TOC entry 4929 (class 2606 OID 119027)
-- Name: review uq_review_member_product; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT uq_review_member_product UNIQUE (member_id, product_id);


--
-- TOC entry 4925 (class 1259 OID 119038)
-- Name: idx_review_product_updated_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_review_product_updated_at ON public.review USING btree (product_id, updated_at DESC);


--
-- TOC entry 4940 (class 2606 OID 119741)
-- Name: review_comment fk_comment_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review_comment
    ADD CONSTRAINT fk_comment_member FOREIGN KEY (member_id) REFERENCES public.member(id);


--
-- TOC entry 4941 (class 2606 OID 119746)
-- Name: review_comment fk_comment_parent; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review_comment
    ADD CONSTRAINT fk_comment_parent FOREIGN KEY (review_id, parent_comment_id) REFERENCES public.review_comment(review_id, id);


--
-- TOC entry 4942 (class 2606 OID 119736)
-- Name: review_comment fk_comment_review; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review_comment
    ADD CONSTRAINT fk_comment_review FOREIGN KEY (review_id) REFERENCES public.review(id) ON DELETE CASCADE;


--
-- TOC entry 4934 (class 2606 OID 118950)
-- Name: member fk_member_role_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.member
    ADD CONSTRAINT fk_member_role_id FOREIGN KEY (role) REFERENCES public.member_role(id);


--
-- TOC entry 4938 (class 2606 OID 119028)
-- Name: review fk_review_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT fk_review_member FOREIGN KEY (member_id) REFERENCES public.member(id);


--
-- TOC entry 4939 (class 2606 OID 119033)
-- Name: review fk_review_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.review
    ADD CONSTRAINT fk_review_product FOREIGN KEY (product_id) REFERENCES public.product(id);


--
-- TOC entry 4936 (class 2606 OID 119001)
-- Name: sale_order_item fk_sale_order_item_product; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_product FOREIGN KEY (product_id) REFERENCES public.product(id);


--
-- TOC entry 4937 (class 2606 OID 118996)
-- Name: sale_order_item fk_sale_order_item_sale_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order_item
    ADD CONSTRAINT fk_sale_order_item_sale_order FOREIGN KEY (sale_order_id) REFERENCES public.sale_order(id);


--
-- TOC entry 4935 (class 2606 OID 118978)
-- Name: sale_order fk_sale_order_member; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sale_order
    ADD CONSTRAINT fk_sale_order_member FOREIGN KEY (member_id) REFERENCES public.member(id);


-- Completed on 2027-01-02 14:12:06

--
-- PostgreSQL database dump complete
--

\unrestrict pdgXPNeHoMJqhPbbtBPxeeXAyd4qH6YRTOTpEwPpUaVbX15vj0TFS3KPpJ5RQrE

