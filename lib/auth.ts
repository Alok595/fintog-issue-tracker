import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectToDatabase } from "@/lib/mongodb";
import { getDemoStore, isMongoConfigured } from "@/lib/demo-store";
import { User, type UserRole } from "@/models/User";

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          return null;
        }

        const email = credentials.email.toLowerCase().trim();

        if (!isMongoConfigured()) {
          const demoUser = getDemoStore().users.find((u) => u.email === email);
          if (!demoUser || demoUser.password !== credentials.password) {
            return null;
          }
          return {
            id: demoUser._id,
            name: demoUser.name,
            email: demoUser.email,
            role: demoUser.role,
          };
        }

        await connectToDatabase();
        let user = await User.findOne({ email }).lean();

        // Auto-provision main admin account on first login in a fresh MongoDB
        if (
          !user &&
          email === "fintog@gmail.com" &&
          credentials.password === "fintog@"
        ) {
          const passwordHash = await bcrypt.hash("fintog@", 10);
          const created = await User.create({
            name: "Fintog Admin",
            email: "fintog@gmail.com",
            passwordHash,
            role: "sir",
          });
          user = created.toObject();
        }

        if (!user) {
          return null;
        }

        const isValid = await bcrypt.compare(
          credentials.password,
          user.passwordHash
        );
        if (!isValid) {
          return null;
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as { role: UserRole }).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.role = (token.role as UserRole) ?? "developer";
      }
      return session;
    },
  },
  secret: process.env.NEXTAUTH_SECRET || "dev-demo-secret-managetwp",
};
