export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ad_campaigns: {
        Row: {
          advertiser_id: number
          created_at: string
          current_clicks: number
          id: string
          package_size: number
          payment_method: string
          platform: string
          price_stars: number
          price_usdt: number
          reviewed_at: string | null
          reward_stars: number
          status: string
          target_clicks: number
          target_url: string
          title: string
          txid: string | null
          youtube_url: string
        }
        ComputedFields: never
        Insert: {
          advertiser_id: number
          created_at?: string
          current_clicks?: number
          id?: string
          package_size?: number
          payment_method: string
          platform?: string
          price_stars?: number
          price_usdt?: number
          reviewed_at?: string | null
          reward_stars?: number
          status?: string
          target_clicks?: number
          target_url: string
          title?: string
          txid?: string | null
          youtube_url: string
        }
        Update: {
          advertiser_id?: number
          created_at?: string
          current_clicks?: number
          id?: string
          package_size?: number
          payment_method?: string
          platform?: string
          price_stars?: number
          price_usdt?: number
          reviewed_at?: string | null
          reward_stars?: number
          status?: string
          target_clicks?: number
          target_url?: string
          title?: string
          txid?: string | null
          youtube_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_campaigns_advertiser_id_fkey"
            columns: ["advertiser_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      admin_wallet: {
        Row: {
          balance: number
          id: number
        }
        ComputedFields: never
        Insert: {
          balance?: number
          id?: number
        }
        Update: {
          balance?: number
          id?: number
        }
        Relationships: []
      }
      game_actions: {
        Row: {
          created_at: string
          id: string
          player_id: number
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          player_id: number
          result: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: number
          result?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "game_actions_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      game_admins: {
        Row: {
          telegram_id: number
        }
        ComputedFields: never
        Insert: {
          telegram_id: number
        }
        Update: {
          telegram_id?: number
        }
        Relationships: []
      }
      gifts: {
        Row: {
          amount: number
          charge_id: string | null
          created_at: string
          fee: number
          gift_type: string
          id: string
          net: number
          paid_at: string | null
          recipient_id: number
          sender_id: number
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          charge_id?: string | null
          created_at?: string
          fee: number
          gift_type: string
          id?: string
          net: number
          paid_at?: string | null
          recipient_id: number
          sender_id: number
          status?: string
        }
        Update: {
          amount?: number
          charge_id?: string | null
          created_at?: string
          fee?: number
          gift_type?: string
          id?: string
          net?: number
          paid_at?: string | null
          recipient_id?: number
          sender_id?: number
          status?: string
        }
        Relationships: []
      }
      players: {
        Row: {
          ads_watched_date: string | null
          ads_watched_today: number
          balance: number
          boost_until: string | null
          created_at: string
          first_name: string
          game_level: number | null
          in_pool: boolean
          joined_pool_at: string | null
          last_checkin: string | null
          last_free_spin: string | null
          last_vip_spin: string | null
          level: number | null
          paid_spins: number
          permanent_xp_boost: boolean
          pool_multiplier: number
          spin_tickets: number | null
          stars_balance: number | null
          streak: number
          telegram_id: number
          total_ads_watched: number
          username: string | null
          vip: boolean
          xp: number
        }
        ComputedFields: never
        Insert: {
          ads_watched_date?: string | null
          ads_watched_today?: number
          balance?: number
          boost_until?: string | null
          created_at?: string
          first_name?: string
          game_level?: never
          in_pool?: boolean
          joined_pool_at?: string | null
          last_checkin?: string | null
          last_free_spin?: string | null
          last_vip_spin?: string | null
          level?: never
          paid_spins?: number
          permanent_xp_boost?: boolean
          pool_multiplier?: number
          spin_tickets?: never
          stars_balance?: never
          streak?: number
          telegram_id: number
          total_ads_watched?: number
          username?: string | null
          vip?: boolean
          xp?: number
        }
        Update: {
          ads_watched_date?: string | null
          ads_watched_today?: number
          balance?: number
          boost_until?: string | null
          created_at?: string
          first_name?: string
          game_level?: never
          in_pool?: boolean
          joined_pool_at?: string | null
          last_checkin?: string | null
          last_free_spin?: string | null
          last_vip_spin?: string | null
          level?: never
          paid_spins?: number
          permanent_xp_boost?: boolean
          pool_multiplier?: number
          spin_tickets?: never
          stars_balance?: never
          streak?: number
          telegram_id?: number
          total_ads_watched?: number
          username?: string | null
          vip?: boolean
          xp?: number
        }
        Relationships: []
      }
      referral_claims: {
        Row: {
          created_at: string
          inviter_id: number
          milestone: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          inviter_id: number
          milestone: number
        }
        Update: {
          created_at?: string
          inviter_id?: number
          milestone?: number
        }
        Relationships: [
          {
            foreignKeyName: "referral_claims_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          invitee_id: number
          inviter_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          invitee_id: number
          inviter_id: number
        }
        Update: {
          created_at?: string
          invitee_id?: number
          inviter_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "referrals_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
          {
            foreignKeyName: "referrals_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      social_task_claims: {
        Row: {
          created_at: string
          player_id: number
          reward_stars: number
          task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          player_id: number
          reward_stars: number
          task_id: string
        }
        Update: {
          created_at?: string
          player_id?: number
          reward_stars?: number
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_task_claims_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      sponsored_task_claims: {
        Row: {
          campaign_id: string
          created_at: string
          player_id: number
          reward_stars: number
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          player_id: number
          reward_stars: number
        }
        Update: {
          campaign_id?: string
          created_at?: string
          player_id?: number
          reward_stars?: number
        }
        Relationships: [
          {
            foreignKeyName: "sponsored_task_claims_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "ad_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sponsored_task_claims_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      star_purchases: {
        Row: {
          amount: number
          charge_id: string | null
          created_at: string
          id: string
          player_id: number
          product: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          charge_id?: string | null
          created_at?: string
          id?: string
          player_id: number
          product: string
          status?: string
        }
        Update: {
          amount?: number
          charge_id?: string | null
          created_at?: string
          id?: string
          player_id?: number
          product?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "star_purchases_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      task_submissions: {
        Row: {
          created_at: string
          id: string
          player_id: number
          proof_path: string
          reviewed_at: string | null
          status: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          player_id: number
          proof_path: string
          reviewed_at?: string | null
          status?: string
          task_id: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: number
          proof_path?: string
          reviewed_at?: string | null
          status?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_submissions_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
          {
            foreignKeyName: "task_submissions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "youtube_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      usdt_requests: {
        Row: {
          created_at: string
          id: string
          player_id: number
          product: string
          reviewed_at: string | null
          status: string
          txid: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          player_id: number
          product: string
          reviewed_at?: string | null
          status?: string
          txid: string
        }
        Update: {
          created_at?: string
          id?: string
          player_id?: number
          product?: string
          reviewed_at?: string | null
          status?: string
          txid?: string
        }
        Relationships: [
          {
            foreignKeyName: "usdt_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      withdrawals: {
        Row: {
          amount: number
          created_at: string
          destination: string
          id: string
          method: string
          player_id: number
          reviewed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          destination: string
          id?: string
          method: string
          player_id: number
          reviewed_at?: string | null
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          destination?: string
          id?: string
          method?: string
          player_id?: number
          reviewed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "withdrawals_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      xp_events: {
        Row: {
          amount: number
          created_at: string
          id: number
          player_id: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: never
          player_id: number
        }
        Update: {
          amount?: number
          created_at?: string
          id?: never
          player_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "xp_events_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["telegram_id"]
          },
        ]
      }
      youtube_tasks: {
        Row: {
          campaign_id: string | null
          created_at: string
          id: string
          reward_amount: number
          reward_type: string
          status: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          created_at?: string
          id?: string
          reward_amount: number
          reward_type: string
          status?: string
          title: string
          url: string
        }
        Update: {
          campaign_id?: string | null
          created_at?: string
          id?: string
          reward_amount?: number
          reward_type?: string
          status?: string
          title?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "youtube_tasks_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: true
            referencedRelation: "ad_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_game_xp: {
        Args: { _amount: number; _player: number }
        Returns: undefined
      }
      claim_referral: {
        Args: { _milestone: number; _player: number }
        Returns: Json
      }
      claim_social_task: {
        Args: { _player: number; _task_id: string }
        Returns: Json
      }
      claim_sponsored_task: {
        Args: { _campaign_id: string; _player: number }
        Returns: Json
      }
      game_action: {
        Args: {
          _action: string
          _count?: number
          _id: string
          _player: number
          _roll?: number
        }
        Returns: Json
      }
      register_game_player: {
        Args: { _id: number; _name: string; _ref?: number; _username: string }
        Returns: undefined
      }
      request_withdrawal: {
        Args: {
          _amount: number
          _destination: string
          _method: string
          _player: number
        }
        Returns: string
      }
      review_campaign: {
        Args: { _admin: number; _approve: boolean; _id: string }
        Returns: boolean
      }
      review_task: {
        Args: { _admin: number; _approve: boolean; _id: string }
        Returns: boolean
      }
      review_usdt: {
        Args: { _admin: number; _approve: boolean; _id: string }
        Returns: boolean
      }
      review_withdrawal: {
        Args: { _admin: number; _id: string; _paid: boolean }
        Returns: boolean
      }
      settle_gift: {
        Args: { _charge_id: string; _gift_id: string }
        Returns: boolean
      }
      settle_star_purchase: {
        Args: { _charge: string; _id: string }
        Returns: boolean
      }
      weekly_leaders: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_name: string
          player_id: number
          xp: number
        }[]
      }
      weekly_pool_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          ends_at: string
          stars: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
