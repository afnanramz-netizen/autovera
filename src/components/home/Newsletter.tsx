"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Check } from "lucide-react";
import { z } from "zod";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/ui/Reveal";
import { Eyebrow } from "@/components/ui/SectionHeading";

const schema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Please enter your email address.")
    .pipe(z.email("Please enter a valid email address.")),
});

type FormValues = z.infer<typeof schema>;

export function Newsletter() {
  const [subscribed, setSubscribed] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), mode: "onSubmit" });

  // Demo only: nothing is stored yet. Phase 4 saves the address in Supabase.
  const onSubmit = async () => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    setSubscribed(true);
  };

  return (
    <section className="border-ivory/10 bg-charcoal border-t py-24 md:py-32">
      <Container className="grid gap-12 lg:grid-cols-2 lg:items-end lg:gap-20">
        <Reveal>
          <Eyebrow>The AUTOVÉRA letter</Eyebrow>
          <h2 className="text-ivory mt-6 font-serif text-4xl leading-[1.05] font-light md:text-6xl">
            New arrivals, <em className="text-gold">before</em> anyone else
          </h2>
          <p className="text-muted mt-6 max-w-md text-base leading-relaxed">
            An occasional note on new additions to the collection and private
            events. No noise.
          </p>
        </Reveal>

        <Reveal delay={0.15}>
          <AnimatePresence mode="wait" initial={false}>
            {subscribed ? (
              <motion.div
                key="success"
                role="status"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="border-gold/40 flex items-start gap-4 border p-6"
              >
                <span className="bg-gold text-obsidian flex size-9 shrink-0 items-center justify-center">
                  <Check className="size-4" strokeWidth={2} />
                </span>
                <div>
                  <p className="text-ivory font-serif text-2xl">
                    Thank you. Your address looks good.
                  </p>
                  <p className="text-muted mt-2 text-sm leading-relaxed">
                    This is a demonstration site, so no email has been stored or
                    sent.
                  </p>
                </div>
              </motion.div>
            ) : (
              <motion.form
                key="form"
                noValidate
                onSubmit={handleSubmit(onSubmit)}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
              >
                <label
                  htmlFor="newsletter-email"
                  className="tracking-luxe text-muted text-[0.65rem] font-semibold uppercase"
                >
                  Email address
                </label>
                <div
                  className={`focus-within:border-gold mt-3 flex border-b transition-colors duration-300 ${
                    errors.email ? "border-red-400" : "border-ivory/25"
                  }`}
                >
                  <input
                    id="newsletter-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    aria-invalid={errors.email ? true : undefined}
                    aria-describedby="newsletter-message"
                    className="text-ivory placeholder:text-muted/60 h-14 min-w-0 flex-1 bg-transparent text-lg outline-none"
                    {...register("email")}
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="tracking-luxe text-gold hover:text-gold-soft flex shrink-0 items-center gap-3 pl-4 text-[0.7rem] font-semibold uppercase transition-colors disabled:opacity-60"
                  >
                    {isSubmitting ? "Sending" : "Subscribe"}
                    <ArrowRight className="size-4" strokeWidth={1.5} />
                  </button>
                </div>
                <p
                  id="newsletter-message"
                  aria-live="polite"
                  className={`mt-3 min-h-5 text-sm ${
                    errors.email ? "text-red-300" : "text-muted"
                  }`}
                >
                  {errors.email?.message ??
                    "We respect your privacy. Unsubscribe at any time."}
                </p>
              </motion.form>
            )}
          </AnimatePresence>
        </Reveal>
      </Container>
    </section>
  );
}
