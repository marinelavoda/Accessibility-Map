import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { listUsers } from "@/server/dashboard";
import { getT } from "@/server/lang";
import { requireRole } from "@/server/require-role";
import { RoleForm } from "./role-form";

export default async function UsersPage() {
  const admin = await requireRole("admin");
  const t = await getT();
  const people = await listUsers();
  const staff = people.filter((person) => person.role !== "user").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{t("Users & roles")}</h1>
        <p className="max-w-prose text-muted-foreground">
          <strong>{t("user")}</strong>: {t("can submit assessments (in the app).")} <strong>{t("reviewer")}</strong>:{" "}
          {t("can also use this dashboard and review submissions.")} <strong>{t("admin")}</strong>:{" "}
          {t("can also manage places and roles.")}
        </p>
        <p className="mt-2 text-sm">
          {t("{accounts}, of which {staff} reviewers or admins.", { accounts: t.n(people.length, "account"), staff })}
        </p>
      </div>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("Name")}</TableHead>
              <TableHead>{t("Email")}</TableHead>
              <TableHead>{t("Joined")}</TableHead>
              <TableHead>{t("Role")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((person) => (
              <TableRow key={person.id}>
                <TableCell className="font-medium">{person.name}</TableCell>
                <TableCell>{person.email}</TableCell>
                <TableCell>{formatDate(person.createdAt, t.lang)}</TableCell>
                <TableCell>
                  {person.id === admin.id ? (
                    <span>{t("{role} (you)", { role: t(person.role) })}</span>
                  ) : (
                    <RoleForm userId={person.id} userName={person.name} role={person.role} />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
