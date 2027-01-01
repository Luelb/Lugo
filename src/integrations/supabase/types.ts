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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          status?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          status?: string
        }
        Relationships: []
      }
      discount_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string | null
          id: string
          is_active: boolean
          kind: string
          max_uses: number | null
          min_subtotal_cents: number
          starts_at: string | null
          times_used: number
          updated_at: string
          value: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          kind: string
          max_uses?: number | null
          min_subtotal_cents?: number
          starts_at?: string | null
          times_used?: number
          updated_at?: string
          value: number
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_active?: boolean
          kind?: string
          max_uses?: number | null
          min_subtotal_cents?: number
          starts_at?: string | null
          times_used?: number
          updated_at?: string
          value?: number
        }
        Relationships: []
      }
      lots: {
        Row: {
          created_at: string
          id: string
          lot_code: string
          notes: string | null
          packed_date: string | null
          product_id: string | null
          roast_date: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lot_code: string
          notes?: string | null
          packed_date?: string | null
          product_id?: string | null
          roast_date?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          lot_code?: string
          notes?: string | null
          packed_date?: string | null
          product_id?: string | null
          roast_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lots_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
          unsubscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          unsubscribed_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          unsubscribed_at?: string | null
        }
        Relationships: []
      }
      order_events: {
        Row: {
          actor_id: string | null
          created_at: string
          event: string
          id: string
          note: string | null
          order_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event: string
          id?: string
          note?: string | null
          order_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event?: string
          id?: string
          note?: string | null
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          form: string
          id: string
          line_total_cents: number
          lot_id: string | null
          order_id: string
          product_name: string
          quantity: number
          size_grams: number
          unit_price_cents: number
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          form: string
          id?: string
          line_total_cents: number
          lot_id?: string | null
          order_id: string
          product_name: string
          quantity: number
          size_grams: number
          unit_price_cents: number
          variant_id?: string | null
        }
        Update: {
          created_at?: string
          form?: string
          id?: string
          line_total_cents?: number
          lot_id?: string | null
          order_id?: string
          product_name?: string
          quantity?: number
          size_grams?: number
          unit_price_cents?: number
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "lots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          admin_notes: string | null
          carrier: string | null
          created_at: string
          customer_email: string
          customer_name: string | null
          customer_phone: string | null
          delivered_at: string | null
          discount_cents: number
          discount_code_id: string | null
          id: string
          idempotency_key: string
          order_number: number
          packed_at: string | null
          paid_at: string | null
          ship_city: string | null
          ship_country: string
          ship_line1: string | null
          ship_line2: string | null
          ship_postal_code: string | null
          ship_state: string | null
          shipped_at: string | null
          shipping_cents: number
          status: string
          stock_applied_at: string | null
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          subtotal_cents: number
          tax_cents: number
          total_cents: number
          tracking_number: string | null
          tracking_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          carrier?: string | null
          created_at?: string
          customer_email: string
          customer_name?: string | null
          customer_phone?: string | null
          delivered_at?: string | null
          discount_cents?: number
          discount_code_id?: string | null
          id?: string
          idempotency_key: string
          order_number?: number
          packed_at?: string | null
          paid_at?: string | null
          ship_city?: string | null
          ship_country?: string
          ship_line1?: string | null
          ship_line2?: string | null
          ship_postal_code?: string | null
          ship_state?: string | null
          shipped_at?: string | null
          shipping_cents?: number
          status?: string
          stock_applied_at?: string | null
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          subtotal_cents?: number
          tax_cents?: number
          total_cents?: number
          tracking_number?: string | null
          tracking_url?: string | null
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          carrier?: string | null
          created_at?: string
          customer_email?: string
          customer_name?: string | null
          customer_phone?: string | null
          delivered_at?: string | null
          discount_cents?: number
          discount_code_id?: string | null
          id?: string
          idempotency_key?: string
          order_number?: number
          packed_at?: string | null
          paid_at?: string | null
          ship_city?: string | null
          ship_country?: string
          ship_line1?: string | null
          ship_line2?: string | null
          ship_postal_code?: string | null
          ship_state?: string | null
          shipped_at?: string | null
          shipping_cents?: number
          status?: string
          stock_applied_at?: string | null
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          subtotal_cents?: number
          tax_cents?: number
          total_cents?: number
          tracking_number?: string | null
          tracking_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_discount_code_id_fkey"
            columns: ["discount_code_id"]
            isOneToOne: false
            referencedRelation: "discount_codes"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          created_at: string
          form: string
          id: string
          is_active: boolean
          price_cents: number
          product_id: string
          size_grams: number
          sku: string | null
          sort_order: number
          stock: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          form: string
          id?: string
          is_active?: boolean
          price_cents: number
          product_id: string
          size_grams: number
          sku?: string | null
          sort_order?: number
          stock?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          form?: string
          id?: string
          is_active?: boolean
          price_cents?: number
          product_id?: string
          size_grams?: number
          sku?: string | null
          sort_order?: number
          stock?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          created_at: string
          description: string | null
          forms: string[]
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          price_cents: number | null
          roast: string
          size_grams: number | null
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          forms?: string[]
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          price_cents?: number | null
          roast: string
          size_grams?: number | null
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          forms?: string[]
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          price_cents?: number | null
          roast?: string
          size_grams?: number | null
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      shop_settings: {
        Row: {
          announcement_active: boolean
          announcement_text: string | null
          flat_shipping_cents: number
          free_shipping_threshold_cents: number | null
          id: boolean
          ship_from_city: string | null
          ship_from_line1: string | null
          ship_from_line2: string | null
          ship_from_name: string | null
          ship_from_phone: string | null
          ship_from_postal_code: string | null
          ship_from_state: string | null
          shop_open: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          announcement_active?: boolean
          announcement_text?: string | null
          flat_shipping_cents?: number
          free_shipping_threshold_cents?: number | null
          id?: boolean
          ship_from_city?: string | null
          ship_from_line1?: string | null
          ship_from_line2?: string | null
          ship_from_name?: string | null
          ship_from_phone?: string | null
          ship_from_postal_code?: string | null
          ship_from_state?: string | null
          shop_open?: boolean
          updated_at?: string
        }
        Update: {
          announcement_active?: boolean
          announcement_text?: string | null
          flat_shipping_cents?: number
          free_shipping_threshold_cents?: number | null
          id?: boolean
          ship_from_city?: string | null
          ship_from_line1?: string | null
          ship_from_line2?: string | null
          ship_from_name?: string | null
          ship_from_phone?: string | null
          ship_from_postal_code?: string | null
          ship_from_state?: string | null
          shop_open?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      wholesale_inquiries: {
        Row: {
          admin_notes: string | null
          business_name: string
          created_at: string
          email: string
          id: string
          location: string | null
          message: string | null
          name: string
          status: string
          weekly_volume: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          business_name: string
          created_at?: string
          email: string
          id?: string
          location?: string | null
          message?: string | null
          name: string
          status?: string
          weekly_volume?: string | null
        }
        Update: {
          admin_notes?: string | null
          business_name?: string
          created_at?: string
          email?: string
          id?: string
          location?: string | null
          message?: string | null
          name?: string
          status?: string
          weekly_volume?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      apply_order_stock: { Args: { _order_id: string }; Returns: undefined }
      get_public_shop_settings: {
        Args: Record<PropertyKey, never>
        Returns: {
          announcement_active: boolean
          announcement_text: string
          flat_shipping_cents: number
          free_shipping_threshold_cents: number
          shop_open: boolean
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      restore_order_stock: { Args: { _order_id: string }; Returns: undefined }
    }
    Enums: {
      app_role: "admin"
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
    Enums: {
      app_role: ["admin"],
    },
  },
} as const
