using UnityEngine;

namespace ShadowOfSivion.Bootstrap
{
    /// <summary>
    /// Shared runtime defaults for the mobile landscape build.
    /// Attach to the first bootstrap scene when it is created.
    /// </summary>
    [DisallowMultipleComponent]
    public sealed class GameBootstrap : MonoBehaviour
    {
        [SerializeField, Min(30)] private int targetFrameRate = 60;

        private void Awake()
        {
            DontDestroyOnLoad(gameObject);
            Screen.orientation = ScreenOrientation.LandscapeLeft;
            Screen.autorotateToLandscapeLeft = true;
            Screen.autorotateToLandscapeRight = true;
            Screen.autorotateToPortrait = false;
            Screen.autorotateToPortraitUpsideDown = false;
            Application.targetFrameRate = Mathf.Clamp(targetFrameRate, 30, 120);
            QualitySettings.vSyncCount = 0;
        }
    }
}
