import { KeyRound, LifeBuoy, LogOut, ShieldCheck } from "lucide-react";
import { AvatarForm } from "@/components/account/AvatarForm";
import { ProfileForm } from "@/components/account/ProfileForm";
import { SignOutButton } from "@/components/account/SignOutButton";
import { ChangePasswordForm } from "@/components/account/dashboard/SettingsForms";
import { ForgotPasswordButton } from "@/components/admin/ForgotPasswordButton";
import { PreferencesForm } from "@/components/admin/PreferencesForm";
import { AdminHeader, Card, Initials } from "@/components/admin/ui";
import type { ProfileData } from "@/lib/account/dashboard-types";
import { formatDate } from "@/lib/admin/format";
import type { AdminAccount, Preferences } from "@/lib/admin/types";

/*
  Administrator settings: only things that really exist.

  - Profile and picture reuse the customer account's own forms, which write
    to the same profile row.
  - Preferences are new and kept in the database against the account.
  - The password is changed here, with the same form and the same check of
    the current password as the customer settings page. "Forgotten it" sends
    the reset link to the administrator's own address.
  - Administrator status cannot be given or removed from here, by design:
    it is granted only from the database (docs/backend/README.md, step 6).
*/
export function SettingsView({
  profile,
  preferences,
  admins,
  currentId,
}: {
  profile: ProfileData;
  preferences: Preferences;
  admins: AdminAccount[];
  currentId: string | null;
}) {
  return (
    <>
      <AdminHeader
        eyebrow="Your account"
        title="Settings"
        description="Your administrator profile, your password, how the Command Center opens for you, and signing out."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card title="Profile">
            <AvatarForm
              initialUrl={profile.avatarUrl}
              initials={profile.initials}
            />
            <div className="mt-8">
              <ProfileForm
                email={profile.email}
                initial={{ fullName: profile.fullName, phone: profile.phone }}
              />
            </div>
          </Card>
          <Card title="Dashboard preferences">
            <PreferencesForm initial={preferences} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card title="Security">
            <ul className="divide-ivory/[0.07] -my-3 divide-y">
              <li className="flex items-start gap-4 py-4">
                <KeyRound
                  className="text-gold/80 mt-0.5 size-4 shrink-0"
                  strokeWidth={1.5}
                />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="text-ivory">Change password</p>
                  <p className="text-muted mt-1 mb-5 text-xs leading-relaxed">
                    Change it whenever you like. Your current password is asked
                    for first, and your other devices are signed out.
                  </p>
                  <ChangePasswordForm />
                </div>
              </li>
              {profile.email && (
                <li className="flex items-start gap-4 py-4">
                  <LifeBuoy
                    className="text-gold/80 mt-0.5 size-4 shrink-0"
                    strokeWidth={1.5}
                  />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="text-ivory">Forgotten your password?</p>
                    <p className="text-muted mt-1 mb-3 text-xs leading-relaxed">
                      We email a reset link to {profile.email}, the address of
                      this account. Open it to choose a new password without
                      knowing the old one.
                    </p>
                    <ForgotPasswordButton email={profile.email} />
                  </div>
                </li>
              )}
              <li className="flex items-start gap-4 py-4">
                <LogOut
                  className="text-gold/80 mt-0.5 size-4 shrink-0"
                  strokeWidth={1.5}
                />
                <div className="text-sm">
                  <p className="text-ivory">Sign out</p>
                  <p className="text-muted mt-1 mb-3 text-xs leading-relaxed">
                    End this session, or every session on every device if you
                    have used a shared computer.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <SignOutButton />
                    <SignOutButton everywhere variant="ghost" />
                  </div>
                </div>
              </li>
            </ul>
          </Card>

          <Card title={`Administrators · ${admins.length}`}>
            <ul className="divide-ivory/[0.07] -my-2 divide-y">
              {admins.map((admin) => (
                <li key={admin.id} className="flex items-center gap-4 py-3.5">
                  <Initials
                    text={(admin.name?.trim() || admin.email || "A")
                      .split(/[\s@.]+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase())
                      .join("")}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-ivory truncate text-sm">
                      {admin.name?.trim() || "No name given"}
                      {admin.id === currentId && (
                        <span className="text-gold ml-2 text-[0.65rem] tracking-[0.16em] uppercase">
                          You
                        </span>
                      )}
                    </p>
                    <p className="text-muted truncate text-xs">
                      {admin.email ?? "No email"} · since{" "}
                      {formatDate(admin.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="text-muted mt-5 flex items-start gap-3 text-xs leading-relaxed">
              <ShieldCheck
                className="text-gold/70 mt-0.5 size-3.5 shrink-0"
                strokeWidth={1.5}
              />
              <span>
                Administrator status is granted only from inside the database,
                never from a web page, so nobody can give it to themselves. The
                steps are in docs/backend/README.md. Each such change is
                recorded in the activity log.
              </span>
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
