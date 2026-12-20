import { type NextRequest, NextResponse } from "next/server"
import { getSupabaseServerClient } from "@/lib/supabase-server"
import { setInstagramSession } from "@/lib/instagram-session"

const GRAPH_VERSION = "v24.0"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const code = searchParams.get("code")
  const error = searchParams.get("error")

  if (error) {
    const redirectUrl = new URL("/", request.url)
    redirectUrl.searchParams.set("error", error)
    return NextResponse.redirect(redirectUrl)
  }

  if (code) {
    const redirectUrl = new URL("/", request.url)
    redirectUrl.searchParams.set("code", code)
    return NextResponse.redirect(redirectUrl)
  }

  return NextResponse.json({ error: "Invalid callback" }, { status: 400 })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { code } = body
    if (!code) return NextResponse.json({ error: "No code" }, { status: 400 })

    // 1. Env Vars
    const clientId = process.env.INSTAGRAM_APP_ID
    const clientSecret = process.env.INSTAGRAM_APP_SECRET
    const redirectUri = process.env.NEXT_PUBLIC_INSTAGRAM_REDIRECT_URI

    if (!clientId || !clientSecret || !redirectUri) {
      throw new Error(
        "Missing Env Vars: Check INSTAGRAM_APP_ID, INSTAGRAM_APP_SECRET, NEXT_PUBLIC_INSTAGRAM_REDIRECT_URI"
      )
    }

    // 2. Exchange Code for Access Token (Facebook Login for Business / Unified Login)
    const tokenUrl = new URL(`https://graph.facebook.com/${GRAPH_VERSION}/oauth/access_token`)
    tokenUrl.searchParams.set("client_id", clientId)
    tokenUrl.searchParams.set("client_secret", clientSecret)
    tokenUrl.searchParams.set("redirect_uri", redirectUri)
    tokenUrl.searchParams.set("code", code)

    const tokenRes = await fetch(tokenUrl.toString(), { method: "GET" })
    const tokenData = await tokenRes.json()

    if (!tokenRes.ok || !tokenData.access_token) {
      const errMsg = tokenData?.error?.message || tokenData?.error_message || "Token failed"
      if (errMsg.toLowerCase().includes("already been used") || errMsg.toLowerCase().includes("has been used")) {
        return NextResponse.json({ error: "Code already used" }, { status: 400 })
      }
      console.error("[v0] 🔴 Token Error:", JSON.stringify(tokenData, null, 2))
      return NextResponse.json({ error: errMsg }, { status: 400 })
    }

    const accessToken: string = tokenData.access_token
    // Unified Login SUAT template is non-expiring; fallback to 10 years if expires_in is absent
    const expiresIn: number = tokenData.expires_in ? Number(tokenData.expires_in) : 60 * 60 * 24 * 365 * 10

    // 3. Get Meta User ID + Connected Instagram Business Account ID
    let loginUserId = ""
    let username = ""
    let businessAccountId = ""
    let pageId = ""
    let profilePic: string | null = null

    try {
      // 3a. Get System User / Meta User + any linked Facebook Pages
      const meRes = await fetch(
        `https://graph.facebook.com/${GRAPH_VERSION}/me?fields=id,name,accounts{id,name,instagram_business_account{id,username,profile_picture_url}}&access_token=${accessToken}`
      )
      const meData = await meRes.json()
      console.log("[v0] 📋 /me response:", JSON.stringify(meData))

      if (meData.id) {
        loginUserId = meData.id.toString()
      }

      // Extract Instagram Business Account linked via Facebook Page (standard Unified Login)
      const pages = meData?.accounts?.data || []
      const pageWithIg = pages.find((p: any) => p?.instagram_business_account?.id)
      if (pageWithIg?.instagram_business_account) {
        const ig = pageWithIg.instagram_business_account
        pageId = pageWithIg.id?.toString() || ""
        businessAccountId = ig.id.toString()
        username = ig.username || ""
        profilePic = ig.profile_picture_url || null
        if (!loginUserId) loginUserId = businessAccountId
      }

      // 3b. Unified Login without Facebook Page: fetch Instagram account assigned to the System User
      if (!username) {
        const assignedRes = await fetch(
          `https://graph.facebook.com/${GRAPH_VERSION}/me/assigned_instagram_accounts?fields=id,username,profile_picture_url&access_token=${accessToken}`
        )
        const assignedData = await assignedRes.json()
        console.log("[v0] 📋 /me/assigned_instagram_accounts:", JSON.stringify(assignedData))

        const ig = assignedData?.data?.[0]
        if (ig?.id) {
          businessAccountId = ig.id.toString()
          username = ig.username || ""
          profilePic = ig.profile_picture_url || null
          if (!loginUserId) loginUserId = businessAccountId
        }
      }

      // 3c. Final fallback if neither returned an Instagram account
      if (!businessAccountId) {
        businessAccountId = loginUserId
      }
      if (!username) {
        username = `user_${businessAccountId || loginUserId}`
      }
    } catch (e) {
      console.error("[v0] /me request failed:", e)
    }

    if (!loginUserId) {
      return NextResponse.json({ error: "Could not resolve Instagram account ID from token" }, { status: 400 })
    }
    if (!username) username = `user_${businessAccountId || loginUserId}`
    if (!businessAccountId) businessAccountId = loginUserId

    // 4. Save/Update User in Supabase
    const supabase = await getSupabaseServerClient()

    const updates: Record<string, any> = {
      username,
      access_token: accessToken,
      token_expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
      updated_at: new Date().toISOString(),
      business_account_id: businessAccountId,
      page_id: pageId || businessAccountId,
    }

    console.log(`[v0] 💾 Saving user: ${username} | id=${loginUserId} | biz_id=${businessAccountId}`)

    const { error: upsertError } = await supabase
      .from("users")
      .upsert({ id: loginUserId, ...updates }, { onConflict: "id" })

    if (upsertError) throw upsertError

    const response = NextResponse.json({
      success: true,
      username,
      userId: loginUserId,
      businessAccountId,
      profilePic,
    })
    setInstagramSession(response, loginUserId, expiresIn)
    return response
  } catch (error: any) {
    console.error("[v0] Callback POST error:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
