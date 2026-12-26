local Players = game:GetService("Players")
local lp = Players.LocalPlayer
local gui = (gethui and gethui()) or lp:WaitForChild("PlayerGui")

local old = gui:FindFirstChild("TestHUD")
if old then old:Destroy() end

local sg = Instance.new("ScreenGui")
sg.Name = "TestHUD"
sg.ResetOnSpawn = false
sg.DisplayOrder = 100000
sg.Parent = gui

local f = Instance.new("Frame")
f.Size = UDim2.fromOffset(280, 120)
f.Position = UDim2.fromScale(0.5, 0.5) - UDim2.fromOffset(140, 60)
f.BackgroundColor3 = Color3.fromRGB(20, 20, 28)
f.Active = true
f.Draggable = true
f.Parent = sg

local t = Instance.new("TextLabel")
t.Size = UDim2.new(1, -16, 0, 36)
t.Position = UDim2.fromOffset(8, 8)
t.BackgroundColor3 = Color3.fromRGB(40, 40, 60)
t.Text = "SPEED HUD OK"
t.TextColor3 = Color3.new(1, 1, 1)
t.Font = Enum.Enum.Font.SourceSansBold
t.TextSize = 18
t.Parent = f

local b = Instance.new("TextButton")
b.Size = UDim2.new(1, -16, 0, 44)
b.Position = UDim2.fromOffset(8, 56)
b.BackgroundColor3 = Color3.fromRGB(220, 60, 90)
b.Text = "BOOST 1000x"
b.TextColor3 = Color3.new(1, 1, 1)
b.Font = Enum.Enum.Font.SourceSansBold
b.TextSize = 18
b.Parent = f
