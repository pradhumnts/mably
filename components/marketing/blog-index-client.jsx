"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { MarketingHeader } from "@/components/marketing/marketing-header";
import { MarketingFooter } from "@/components/marketing/marketing-footer";
import { formatBlogDate } from "@/lib/marketing/blog-format";

const APP_SIGN_UP = "https://app.mably.io/?intent=signup";

export function BlogIndexClient({ posts }) {
  return (
    <>
      <MarketingHeader theme="light" />

      <main>
        {/* ── Hero ── */}
        <section className="bg-[#faf9f6] pb-16 pt-36 sm:pb-20 sm:pt-44">
          <div className="mx-auto max-w-7xl px-4 sm:px-5">
            <span className="inline-block rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-orange-600">
              Blog
            </span>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-zinc-900 sm:text-5xl">
              Freelancer guides &amp; resources
            </h1>
            <p className="mt-4 max-w-xl text-lg text-zinc-500 leading-relaxed">
              Practical advice on client portals, project delivery, and building
              a freelance practice that doesn&apos;t live in your inbox.
            </p>
          </div>
        </section>

        {/* ── Posts grid ── */}
        <section className="bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-5">
            {posts.length === 0 ? (
              <p className="text-zinc-400">No posts yet — check back soon.</p>
            ) : (
              <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {posts.map((post, i) => (
                  <article key={post.slug} className="group">
                    <Link href={`/blog/${post.slug}`} className="block overflow-hidden rounded-2xl bg-zinc-100">
                      {post.coverImage ? (
                        <img
                          src={post.coverImage}
                          alt={post.coverAlt || post.title}
                          className="aspect-[16/9] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                          draggable={false}
                        />
                      ) : (
                        <div className="aspect-[16/9] w-full bg-gradient-to-br from-orange-50 to-zinc-100" />
                      )}
                    </Link>

                    <div className="mt-4">
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <span className="font-semibold uppercase tracking-[0.12em] text-orange-500">
                          {post.category}
                        </span>
                        <span>·</span>
                        <time dateTime={post.publishedAt}>
                          {formatBlogDate(post.publishedAt)}
                        </time>
                        <span>·</span>
                        <span>{post.readingTime}</span>
                      </div>

                      <h2 className="mt-2 text-base font-bold leading-snug text-zinc-900 sm:text-lg">
                        <Link
                          href={`/blog/${post.slug}`}
                          className="transition-colors duration-200 hover:text-orange-500"
                        >
                          {post.title}
                        </Link>
                      </h2>

                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-zinc-500">
                        {post.description}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* ── Final CTA — same pattern as /for pages ── */}
        <section className="relative overflow-hidden px-4 py-28 sm:px-5 sm:py-40">
          <img
            src="/images/landing/testimonials.webp"
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            draggable={false}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/50 to-black/65" />
          <div className="relative z-10 mx-auto max-w-3xl text-center text-white">
            <h2 className="text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl lg:text-[2.75rem]">
              Give every client a portal they&apos;ll love.{" "}
              <span className="text-orange-400">
                From $12/mo.
              </span>
            </h2>
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <a
                href={APP_SIGN_UP}
                className="inline-flex h-12 items-center rounded-full bg-orange-500 px-10 text-sm font-semibold text-white transition hover:bg-orange-600"
              >
                Try Mably for Free
              </a>
              <a
                href="https://app.mably.io/demo"
                className="inline-flex h-12 items-center rounded-full border border-white/30 bg-white/10 px-8 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                Explore the demo
              </a>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter noBorder />
    </>
  );
}
