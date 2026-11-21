
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "activity_entries": {
                  Row: {
                    "activity_type_id": string,"count": number,"entry_date": string,"id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activity_type_id": string,"count"?: number,"entry_date": string,"id"?: string,"user_id": string
                  }
                  Update: {
                    "activity_type_id"?: string,"count"?: number,"entry_date"?: string,"id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_entries_activity_type_id_fkey"
      columns: ["activity_type_id"]
isOneToOne: false
      referencedRelation: "activity_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"activity_types": {
                  Row: {
                    "category": string,"funnel_step": number | null,"id": string,"is_active": boolean,"is_appointment": boolean,"key": string,"name": string,"org_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"funnel_step"?: number | null,"id"?: string,"is_active"?: boolean,"is_appointment"?: boolean,"key": string,"name": string,"org_id": string,"sort_order"?: number
                  }
                  Update: {
                    "category"?: string,"funnel_step"?: number | null,"id"?: string,"is_active"?: boolean,"is_appointment"?: boolean,"key"?: string,"name"?: string,"org_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_types_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"id": number,"new_data": Json | null,"old_data": Json | null,"owner_id": string | null,"row_id": string,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"owner_id"?: string | null,"row_id": string,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"owner_id"?: string | null,"row_id"?: string,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"career_levels": {
                  Row: {
                    "area_caps": (number)[] | null,"can_lead": boolean,"created_at": string,"id": string,"is_active": boolean,"key": string,"name": string,"notes": string | null,"org_id": string,"period": Database["public"]['Enums']["period_type"],"predecessor_id": string | null,"profi_cap_pct": number | null,"provision_rate": number,"qualification": string | null,"quality_max_pct": number | null,"req_own_volume": number | null,"req_team_volume": number | null,"retention_pct": number,"sort_order": number,"track": Database["public"]['Enums']["career_track"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "area_caps"?: (number)[] | null,"can_lead"?: boolean,"created_at"?: string,"id"?: string,"is_active"?: boolean,"key": string,"name": string,"notes"?: string | null,"org_id": string,"period"?: Database["public"]['Enums']["period_type"],"predecessor_id"?: string | null,"profi_cap_pct"?: number | null,"provision_rate": number,"qualification"?: string | null,"quality_max_pct"?: number | null,"req_own_volume"?: number | null,"req_team_volume"?: number | null,"retention_pct"?: number,"sort_order": number,"track": Database["public"]['Enums']["career_track"],"updated_at"?: string
                  }
                  Update: {
                    "area_caps"?: (number)[] | null,"can_lead"?: boolean,"created_at"?: string,"id"?: string,"is_active"?: boolean,"key"?: string,"name"?: string,"notes"?: string | null,"org_id"?: string,"period"?: Database["public"]['Enums']["period_type"],"predecessor_id"?: string | null,"profi_cap_pct"?: number | null,"provision_rate"?: number,"qualification"?: string | null,"quality_max_pct"?: number | null,"req_own_volume"?: number | null,"req_team_volume"?: number | null,"retention_pct"?: number,"sort_order"?: number,"track"?: Database["public"]['Enums']["career_track"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "career_levels_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "career_levels_predecessor_id_fkey"
      columns: ["predecessor_id"]
isOneToOne: false
      referencedRelation: "career_levels"
      referencedColumns: ["id"]
    }
                  ]
                },"career_milestones": {
                  Row: {
                    "achieved_date": string | null,"level_id": string,"planned_date": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "achieved_date"?: string | null,"level_id": string,"planned_date"?: string | null,"user_id": string
                  }
                  Update: {
                    "achieved_date"?: string | null,"level_id"?: string,"planned_date"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "career_milestones_level_id_fkey"
      columns: ["level_id"]
isOneToOne: false
      referencedRelation: "career_levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "career_milestones_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"career_plans": {
                  Row: {
                    "target_date": string | null,"target_level_id": string | null,"target_monthly_income": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "target_date"?: string | null,"target_level_id"?: string | null,"target_monthly_income"?: number | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "target_date"?: string | null,"target_level_id"?: string | null,"target_monthly_income"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "career_plans_target_level_id_fkey"
      columns: ["target_level_id"]
isOneToOne: false
      referencedRelation: "career_levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "career_plans_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"checkins": {
                  Row: {
                    "answers": NonNullable<Json>,"created_at": string,"id": string,"kind": string,"shared_with_upline": boolean,"updated_at": string,"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answers"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"kind": string,"shared_with_upline"?: boolean,"updated_at"?: string,"user_id": string,"week_start": string
                  }
                  Update: {
                    "answers"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"kind"?: string,"shared_with_upline"?: boolean,"updated_at"?: string,"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkins_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"deals": {
                  Row: {
                    "appointment_date": string | null,"created_at": string,"customer_ref": string,"expected_commission": number | null,"id": string,"is_own_contract": boolean,"meeting_type_id": string | null,"note": string | null,"partner_company": string | null,"planned_month": string,"planned_volume": number,"product_category_id": string | null,"product_name": string | null,"reported_at": string | null,"reported_volume": number | null,"status": Database["public"]['Enums']["deal_status"],"submitted_at": string | null,"submitted_volume": number | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appointment_date"?: string | null,"created_at"?: string,"customer_ref": string,"expected_commission"?: number | null,"id"?: string,"is_own_contract"?: boolean,"meeting_type_id"?: string | null,"note"?: string | null,"partner_company"?: string | null,"planned_month": string,"planned_volume"?: number,"product_category_id"?: string | null,"product_name"?: string | null,"reported_at"?: string | null,"reported_volume"?: number | null,"status"?: Database["public"]['Enums']["deal_status"],"submitted_at"?: string | null,"submitted_volume"?: number | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "appointment_date"?: string | null,"created_at"?: string,"customer_ref"?: string,"expected_commission"?: number | null,"id"?: string,"is_own_contract"?: boolean,"meeting_type_id"?: string | null,"note"?: string | null,"partner_company"?: string | null,"planned_month"?: string,"planned_volume"?: number,"product_category_id"?: string | null,"product_name"?: string | null,"reported_at"?: string | null,"reported_volume"?: number | null,"status"?: Database["public"]['Enums']["deal_status"],"submitted_at"?: string | null,"submitted_volume"?: number | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "deals_meeting_type_id_fkey"
      columns: ["meeting_type_id"]
isOneToOne: false
      referencedRelation: "activity_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deals_product_category_id_fkey"
      columns: ["product_category_id"]
isOneToOne: false
      referencedRelation: "product_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "deals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"month_plans": {
                  Row: {
                    "confirmed_at": string | null,"created_at": string,"id": string,"month": string,"note": string | null,"status": string,"target_volume": number,"targets": NonNullable<Json>,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confirmed_at"?: string | null,"created_at"?: string,"id"?: string,"month": string,"note"?: string | null,"status"?: string,"target_volume"?: number,"targets"?: NonNullable<Json>,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "confirmed_at"?: string | null,"created_at"?: string,"id"?: string,"month"?: string,"note"?: string | null,"status"?: string,"target_volume"?: number,"targets"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "month_plans_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "created_at": string,"default_funnel": NonNullable<Json>,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"default_funnel"?: NonNullable<Json>,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string,"default_funnel"?: NonNullable<Json>,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_categories": {
                  Row: {
                    "group_name": string,"id": string,"is_active": boolean,"name": string,"org_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "group_name": string,"id"?: string,"is_active"?: boolean,"name": string,"org_id": string,"sort_order"?: number
                  }
                  Update: {
                    "group_name"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"org_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_categories_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "career_level_id": string | null,"created_at": string,"email": string,"full_name": string,"funnel": NonNullable<Json>,"id": string,"is_active": boolean,"is_admin": boolean,"level_since": string,"manager_id": string | null,"org_id": string,"start_date": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "career_level_id"?: string | null,"created_at"?: string,"email": string,"full_name": string,"funnel"?: NonNullable<Json>,"id": string,"is_active"?: boolean,"is_admin"?: boolean,"level_since"?: string,"manager_id"?: string | null,"org_id": string,"start_date"?: string,"updated_at"?: string
                  }
                  Update: {
                    "career_level_id"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string,"funnel"?: NonNullable<Json>,"id"?: string,"is_active"?: boolean,"is_admin"?: boolean,"level_since"?: string,"manager_id"?: string | null,"org_id"?: string,"start_date"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_career_level_id_fkey"
      columns: ["career_level_id"]
isOneToOne: false
      referencedRelation: "career_levels"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_manager_id_fkey"
      columns: ["manager_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"settlements": {
                  Row: {
                    "commission": number,"created_at": string,"deal_id": string,"id": string,"kind": string,"note": string | null,"settled_at": string,"statement_label": string | null,"user_id": string,"volume": number
                  }
                  ComputedFields: never
                  Insert: {
                    "commission"?: number,"created_at"?: string,"deal_id": string,"id"?: string,"kind"?: string,"note"?: string | null,"settled_at": string,"statement_label"?: string | null,"user_id": string,"volume": number
                  }
                  Update: {
                    "commission"?: number,"created_at"?: string,"deal_id"?: string,"id"?: string,"kind"?: string,"note"?: string | null,"settled_at"?: string,"statement_label"?: string | null,"user_id"?: string,"volume"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "settlements_deal_id_user_id_fkey"
      columns: ["deal_id","user_id"]
isOneToOne: false
      referencedRelation: "deals"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "settlements_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"task_types": {
                  Row: {
                    "default_due_days": number,"id": string,"is_active": boolean,"key": string,"name": string,"org_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "default_due_days"?: number,"id"?: string,"is_active"?: boolean,"key": string,"name": string,"org_id": string,"sort_order"?: number
                  }
                  Update: {
                    "default_due_days"?: number,"id"?: string,"is_active"?: boolean,"key"?: string,"name"?: string,"org_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_types_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "created_at": string,"deal_id": string | null,"description": string | null,"done_at": string | null,"due_date": string | null,"id": string,"priority": string,"source": string,"status": string,"task_type_id": string | null,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"deal_id"?: string | null,"description"?: string | null,"done_at"?: string | null,"due_date"?: string | null,"id"?: string,"priority"?: string,"source"?: string,"status"?: string,"task_type_id"?: string | null,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"deal_id"?: string | null,"description"?: string | null,"done_at"?: string | null,"due_date"?: string | null,"id"?: string,"priority"?: string,"source"?: string,"status"?: string,"task_type_id"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_deal_id_user_id_fkey"
      columns: ["deal_id","user_id"]
isOneToOne: false
      referencedRelation: "deals"
      referencedColumns: ["id","user_id"]
    },{
      foreignKeyName: "tasks_task_type_id_fkey"
      columns: ["task_type_id"]
isOneToOne: false
      referencedRelation: "task_types"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"vision_goals": {
                  Row: {
                    "category": string,"created_at": string,"description": string | null,"id": string,"image_credit": string | null,"image_url": string | null,"is_north_star": boolean,"meaning": string | null,"priority": number,"progress_pct": number,"shared_with_upline": boolean,"status": string,"target_amount": number | null,"target_date": string | null,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"image_credit"?: string | null,"image_url"?: string | null,"is_north_star"?: boolean,"meaning"?: string | null,"priority"?: number,"progress_pct"?: number,"shared_with_upline"?: boolean,"status"?: string,"target_amount"?: number | null,"target_date"?: string | null,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"image_credit"?: string | null,"image_url"?: string | null,"is_north_star"?: boolean,"meaning"?: string | null,"priority"?: number,"progress_pct"?: number,"shared_with_upline"?: boolean,"status"?: string,"target_amount"?: number | null,"target_date"?: string | null,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vision_goals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"week_plans": {
                  Row: {
                    "appointments_booked": number | null,"appointments_target": number | null,"booked_at": string | null,"confirmed_at": string | null,"created_at": string,"focus": string | null,"id": string,"status": string,"target_volume": number,"targets": NonNullable<Json>,"updated_at": string,"user_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "appointments_booked"?: number | null,"appointments_target"?: number | null,"booked_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"focus"?: string | null,"id"?: string,"status"?: string,"target_volume"?: number,"targets"?: NonNullable<Json>,"updated_at"?: string,"user_id": string,"week_start": string
                  }
                  Update: {
                    "appointments_booked"?: number | null,"appointments_target"?: number | null,"booked_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"focus"?: string | null,"id"?: string,"status"?: string,"target_volume"?: number,"targets"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "week_plans_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "v_activity_monthly": {
                  Row: {
                    "activity_key": string,"count": number | null,"month": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "activity_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"v_activity_weekly": {
                  Row: {
                    "activity_key": string,"count": number | null,"user_id": string,"week_start": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "activity_entries_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"v_open_tasks": {
                  Row: {
                    "open_tasks": number | null,"overdue_tasks": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "tasks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"v_pipeline": {
                  Row: {
                    "oldest_submitted": string | null,"planned_deals": number | null,"planned_volume": number | null,"reported_deals": number | null,"reported_volume": number | null,"submitted_deals": number | null,"submitted_volume": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "deals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"v_planned_monthly": {
                  Row: {
                    "month": string,"open_deals": number | null,"open_volume": number | null,"user_id": string,"volume": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "deals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"v_reported_monthly": {
                  Row: {
                    "deals": number | null,"month": string | null,"user_id": string,"volume": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "deals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"v_reported_weekly": {
                  Row: {
                    "deals": number | null,"user_id": string,"volume": number | null,"week_start": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "deals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"v_settled_monthly": {
                  Row: {
                    "commission": number | null,"month": string | null,"positions": number | null,"user_id": string,"volume": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "settlements_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"v_submitted_monthly": {
                  Row: {
                    "deals": number | null,"month": string | null,"user_id": string,"volume": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "deals_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            [_ in never]: never
          }
          Enums: {
            "career_track": "qualifikation"|"berater"|"fuehrung"|"profi","deal_status": "geplant"|"gemeldet"|"eingereicht"|"abgerechnet"|"storniert"|"verloren","period_type": "none"|"since_start"|"rolling_6m"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "career_track": ["qualifikation", "berater", "fuehrung", "profi"],"deal_status": ["geplant", "gemeldet", "eingereicht", "abgerechnet", "storniert", "verloren"],"period_type": ["none", "since_start", "rolling_6m"]
          }
        }
} as const
