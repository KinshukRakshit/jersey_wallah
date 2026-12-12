# Jersey Shop — Supabase + Public Hosting Setup Guide

Your website is built in `c:\Users\basan\Downloads\image` with:
- **Public Storefront (`index.html`)**: 3 sections (**Football Jerseys**, **Cricket Jerseys**, **Jackets**), live **Available / Out of Stock** badges, search & filter, and **Order / Contact Owner** modal (WhatsApp + Phone + Website Delivery Request).
- **Protected Owner Route (`admin.html` / `/admin`) & Login (`login.html` / `/login`)**: Powered by **Supabase Auth** + Postgres **Row Level Security (RLS)** so only your registered owner account can add jerseys, upload photos, set prices, toggle availability, update shop contact info, and view customer delivery requests.

---

## Step 1: Set up your Supabase Database, Auth & Storage

1. Open your Supabase project (for example `https://supabase.com/dashboard/project/nrucaxtbmpjpvpkzxdpb`).
2. Go to **SQL Editor** -> **New query**.
3. Copy and paste the entire contents of `supabase/schema.sql` and click **Run**.
   - This creates `jerseys`, `shop_settings`, `delivery_inquiries`, `shop_admins`, enables **RLS** on every table, sets explicit grants, and creates the `jersey-images` storage bucket.
4. Create your Owner login account:
   - Go to **Authentication** -> **Users** -> **Add user** -> **Create new user**.
   - Enter your owner email & password (check **Auto Confirm User**).
   - *(Optional)* Under **Authentication** -> **Sign In / Providers** (or **Auth Settings**), disable public sign-ups if only you will ever log in.
5. Grant Owner Admin access to that email by running this in **SQL Editor**:
   ```sql
   insert into public.shop_admins (user_id, email)
   select id, email from auth.users where email = 'your-owner-email@example.com'
   on conflict (user_id) do nothing;
   ```

## Step 2: Connect the Website to Supabase

1. In Supabase Dashboard, go to **Project Settings** -> **API Keys** (or **Data API**).
2. Copy your **Project URL** (`https://<project-ref>.supabase.co`) and your **Publishable key** (`sb_publishable_...`).
   - *Never use the Secret / `service_role` key in `js/config.js`.*
3. Open `js/config.js` and paste them:
   ```js
   export const SUPABASE_CONFIG = {
     url: "https://nrucaxtbmpjpvpkzxdpb.supabase.co",
     publishableKey: "sb_publishable_...",
   };
   ```

## Step 3: Add Your First Jerseys & Owner Contact Details

1. Open your site locally or after publishing, and go to `/login.html` (or `/login` on Vercel).
2. Sign in with your owner email & password — you will be redirected to `/admin.html` (or `/admin`).
3. Update **Shop & Owner Contact Settings** (Shop Name, Currency symbol like `₹` / `$` / `₨`, WhatsApp number, Phone, Delivery Note).
4. Add jerseys under **Football Jerseys**, **Cricket Jerseys**, or **Jackets**, set their prices, upload photos, and toggle **Available / Out of Stock** anytime.

## Step 4: Publish Publicly (Vercel / Netlify / Cloudflare Pages)

Because this app uses clean static HTML + ES Modules with zero build step required, you can publish `c:\Users\basan\Downloads\image` directly:

- **Vercel**: Push this folder to GitHub and import it in [vercel.com/new](https://vercel.com/new) (Framework Preset: **Other**, Build Command: leave empty, Output Directory: `.`), or deploy with the Vercel plugin/CLI. `vercel.json` automatically enables `/admin` and `/login` clean routes.
- **After publishing**, add your live public domain (e.g. `https://your-shop.vercel.app`) in Supabase Dashboard -> **Authentication** -> **URL Configuration** -> **Site URL** and **Redirect URLs**.
